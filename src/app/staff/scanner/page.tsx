
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { createClient } from "@/lib/supabase/client";

type StaffTask = {
  id: string;
  customer_id: string;
  cart_item_id: string;
  status: string;
  assigned_staff_id: string;
  cart_items: {
    quantity: number;
    products: {
      name: string;
      barcode: string;
    } | null;
  } | null;
};

type VerificationResult = {
  matched: boolean;
  status: string;
  message: string;
};

export default function StaffScannerPage() {
  const supabase = createClient();
  const router = useRouter();

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<StaffTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState("");
  const [resultType, setResultType] = useState<
    "success" | "error" | "info" | ""
  >("");

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;

    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }
        await scanner.clear();
      } catch (error) {
        console.error("Scanner stop error:", error);
      }

      scannerRef.current = null;
    }

    setScanning(false);
  }, []);

  const loadTasks = useCallback(async () => {
    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError || !userData.user) {
      router.replace("/staff/login");
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.user.id)
      .single();

    if (
      profileError ||
      !profile ||
      !["staff", "admin"].includes(profile.role)
    ) {
      router.replace("/staff/login");
      return;
    }

    const { data, error } = await supabase
      .from("staff_tasks")
      .select(`
        id,
        customer_id,
        cart_item_id,
        status,
        assigned_staff_id,
        cart_items (
          quantity,
          products (
            name,
            barcode
          )
        )
      `)
      .eq("assigned_staff_id", userData.user.id)
      .eq("status", "accepted")
      .order("requested_at", { ascending: true });

    if (error) {
      console.error("Task loading error:", error);
      setMessage("Could not load your accepted tasks.");
      setResultType("error");
      setTasks([]);
    } else {
      setTasks((data || []) as unknown as StaffTask[]);
    }

    setLoading(false);
  }, [router, supabase]);

  useEffect(() => {
    loadTasks();

    return () => {
      const scanner = scannerRef.current;

      if (scanner) {
        if (scanner.isScanning) {
          void scanner.stop().catch(console.error);
        }
        scannerRef.current = null;
      }
    };
  }, [loadTasks]);

  const verifyBarcode = useCallback(
    async (scannedBarcode: string) => {
      if (!selectedTask || processingRef.current) return;

      processingRef.current = true;
      await stopScanner();

      setMessage("Checking barcode...");
      setResultType("info");

      const { data, error } = await supabase.rpc(
        "verify_staff_task_barcode",
        {
          p_task_id: selectedTask.id,
          p_scanned_barcode: scannedBarcode,
        }
      );

      if (error) {
        console.error("Verification error:", error);
        setMessage(error.message || "Barcode verification failed.");
        setResultType("error");
        processingRef.current = false;
        return;
      }

      const verification = data as VerificationResult;

      if (verification?.matched === true) {
        setMessage(
          "MATCH! Product verified successfully. Task marked as Collected."
        );
        setResultType("success");
        setSelectedTask(null);
        await loadTasks();
      } else {
        setMessage(
          verification?.message || "MISMATCH! This is not the requested product."
        );
        setResultType("error");
      }

      processingRef.current = false;
    },
    [selectedTask, stopScanner, supabase, loadTasks]
  );

  const startScanner = async () => {
    if (!selectedTask || starting || scanning) return;

    setMessage("");
    setResultType("");
    setStarting(true);
    processingRef.current = false;

    try {
      const scanner = new Html5Qrcode("staff-barcode-reader", {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
        ],
        verbose: false,
      });

      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 260, height: 150 },
          aspectRatio: 1.5,
        },
        (decodedText) => {
          void verifyBarcode(decodedText);
        },
        () => {}
      );

      setScanning(true);
    } catch (error) {
      console.error("Camera error:", error);
      setMessage(
        "Could not start the camera. Allow camera permission and try again."
      );
      setResultType("error");
      scannerRef.current = null;
    } finally {
      setStarting(false);
    }
  };

  const handleLogout = async () => {
    await stopScanner();
    await supabase.auth.signOut();
    router.replace("/staff/login");
    router.refresh();
  };

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-8 text-[#173B2F]">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">PocketMart Staff Scanner</h1>
            <p className="mt-2 text-sm text-[#6B756C]">
              Scan and verify collected products.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-xl border border-[#B6A58A] px-4 py-2 text-sm font-semibold"
          >
            Logout
          </button>
        </header>

        <section className="rounded-2xl border border-[#B6A58A] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">My Accepted Tasks</h2>
            <button
              onClick={loadTasks}
              className="rounded-lg bg-[#F7F5EE] px-3 py-2 text-sm font-semibold"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="py-6 text-center">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="rounded-xl bg-[#F7F5EE] p-5 text-center">
              No accepted tasks available. Accept a task from your dashboard
              first.
            </p>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => {
                    void stopScanner();
                    setSelectedTask(task);
                    setMessage("");
                    setResultType("");
                  }}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    selectedTask?.id === task.id
                      ? "border-[#355E3B] bg-[#F0F5EF]"
                      : "border-[#B6A58A] bg-white hover:bg-[#F7F5EE]"
                  }`}
                >
                  <p className="font-semibold">
                    {task.cart_items?.products?.name || "Product"}
                  </p>
                  <p className="mt-1 text-sm text-[#6B756C]">
                    Quantity: {task.cart_items?.quantity ?? "N/A"}
                  </p>
                  <p className="mt-1 text-xs text-[#6B756C]">
                    Task: {task.id.slice(0, 8)}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-[#355E3B]">
                    ACCEPTED
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {selectedTask && (
          <section className="mt-6 rounded-2xl border border-[#B6A58A] bg-white p-5 shadow-sm">
            <h2 className="text-xl font-bold">Scan Physical Product</h2>

            <div className="my-4 rounded-xl bg-[#F7F5EE] p-4">
              <p className="text-sm text-[#6B756C]">Selected product</p>
              <p className="mt-1 text-lg font-bold">
                {selectedTask.cart_items?.products?.name || "Product"}
              </p>
              <p className="mt-1 text-sm">
                Quantity: {selectedTask.cart_items?.quantity ?? "N/A"}
              </p>
            </div>

            <div
              id="staff-barcode-reader"
              className="min-h-[100px] w-full overflow-hidden rounded-xl"
            />

            <div className="mt-4 flex flex-wrap gap-3">
              {!scanning ? (
                <button
                  onClick={startScanner}
                  disabled={starting}
                  className="rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {starting ? "Starting Camera..." : "Start Scanner"}
                </button>
              ) : (
                <button
                  onClick={() => void stopScanner()}
                  className="rounded-xl border border-[#B6A58A] px-5 py-3 font-semibold"
                >
                  Stop Scanner
                </button>
              )}

              <button
                onClick={() => {
                  void stopScanner();
                  setSelectedTask(null);
                  setMessage("");
                  setResultType("");
                }}
                className="rounded-xl border border-[#B6A58A] px-5 py-3 font-semibold"
              >
                Cancel
              </button>
            </div>

            <p className="mt-3 text-xs text-[#6B756C]">
              Point the phone's rear camera at the product barcode.
            </p>
          </section>
        )}

        {message && (
          <div
            className={`mt-6 rounded-xl border p-4 font-semibold ${
              resultType === "success"
                ? "border-green-300 bg-green-50 text-green-800"
                : resultType === "error"
                  ? "border-red-300 bg-red-50 text-red-800"
                  : "border-blue-300 bg-blue-50 text-blue-800"
            }`}
          >
            {message}
          </div>
        )}

        <div className="mt-6">
          <button
            onClick={() => router.push("/staff/dashboard")}
            className="text-sm font-semibold text-[#355E3B] underline"
          >
            Back to Staff Dashboard
          </button>
        </div>
      </div>
    </main>
  );
}
