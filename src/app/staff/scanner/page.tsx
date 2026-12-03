
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { createClient } from "@/lib/supabase/client";
import { StaffTaskListSkeleton } from "@/components/ui/skeleton";
import { gsap } from "gsap";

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
  const lastScannedBarcodeRef = useRef<string | null>(null);
  const taskMatchedRef = useRef(false);
  const resultPanelRef = useRef<HTMLDivElement | null>(null);

  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<StaffTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [frameState, setFrameState] = useState<
    "scanning" | "match" | "mismatch"
  >("scanning");
  const [autoStart, setAutoStart] = useState(false);
  const [message, setMessage] = useState("");
  const [resultType, setResultType] = useState<
    "success" | "error" | "info" | ""
  >("");

  useEffect(() => {
    const panel = resultPanelRef.current;
    if (!panel || !message) return;
    gsap.fromTo(
      panel,
      { autoAlpha: 0, y: 18, scale: 0.96 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.48, ease: "back.out(1.6)", overwrite: true }
    );
  }, [message, resultType]);

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;

    if (!scanner) {
      setScanning(false);
      return true;
    }

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch (error) {
      console.error("Scanner stop error:", error);
    }

    try {
      await scanner.clear();
    } catch (error) {
      console.error("Scanner clear error:", error);
    }

    if (scanner.isScanning) {
      setScanning(true);
      setMessage("Camera could not be stopped. Please try again.");
      setResultType("error");
      return false;
    }

    if (scannerRef.current === scanner) {
      scannerRef.current = null;
    }

    setScanning(false);
    return true;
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

    if (profile.role === "admin") {
      const { data: assurance, error: assuranceError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (assuranceError || assurance?.currentLevel !== "aal2") {
        router.replace("/admin/login");
        return;
      }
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
      setMessage("Could not load accepted tasks.");
      setResultType("error");
      setTasks([]);
    } else {
      setTasks((data || []) as unknown as StaffTask[]);
    }

    setLoading(false);
  }, [router, supabase]);

  const verifyBarcode = useCallback(
    async (scannedBarcode: string) => {
      if (
        !selectedTask ||
        processingRef.current ||
        taskMatchedRef.current ||
        lastScannedBarcodeRef.current === scannedBarcode
      ) {
        return;
      }

      processingRef.current = true;
      lastScannedBarcodeRef.current = scannedBarcode;
      setProcessing(true);

      setMessage("Checking product...");
      setResultType("info");
      setFrameState("scanning");

      try {
        const { data, error } = await supabase.rpc(
          "verify_staff_task_barcode",
          {
            p_task_id: selectedTask.id,
            p_scanned_barcode: scannedBarcode,
          }
        );

        if (error) {
          console.error("Verification error:", error);
          await stopScanner();
          setMessage(error.message || "Verification failed. Please try again.");
          setResultType("error");
          return;
        }

        const verification = data as VerificationResult;

        if (verification?.matched === true) {
          taskMatchedRef.current = true;
          setFrameState("match");
          const scannerStopped = await stopScanner();
          setMessage(
            scannerStopped
              ? "MATCH! Product verified successfully."
              : "MATCH! Product verified successfully. Camera could not be stopped; use Stop Camera to retry."
          );
          setResultType("success");
          await loadTasks();
          if (scannerStopped) {
            setSelectedTask(null);
          }
        } else {
          setFrameState("mismatch");
          const mismatchMessage =
            verification?.message || "This is not the requested product.";
          setMessage(
            /\bmismatch\b/i.test(mismatchMessage)
              ? mismatchMessage
              : `MISMATCH! ${mismatchMessage}`
          );
          setResultType("error");
        }
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [selectedTask, stopScanner, supabase, loadTasks]
  );

  const startScanner = useCallback(async () => {
    if (
      !selectedTask ||
      starting ||
      scanning ||
      processingRef.current ||
      taskMatchedRef.current
    ) {
      return;
    }

    setMessage("");
    setResultType("");
    setFrameState("scanning");
    setStarting(true);
    processingRef.current = false;
    lastScannedBarcodeRef.current = null;

    let scanner: Html5Qrcode | null = null;

    try {
      scanner = new Html5Qrcode("staff-barcode-reader", {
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

      if (scanner) {
        try {
          if (scanner.isScanning) await scanner.stop();
          await scanner.clear();
        } catch (cleanupError) {
          console.error("Camera cleanup error:", cleanupError);
        }
      }

      scannerRef.current = null;
      setFrameState("scanning");
      setMessage("Camera could not start. Check camera permission and try again.");
      setResultType("error");
    } finally {
      setStarting(false);
    }
  }, [selectedTask, starting, scanning, verifyBarcode]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadTasks();
    });

    return () => {
      active = false;
      const scanner = scannerRef.current;

      if (scanner) {
        if (scanner.isScanning) {
          void scanner.stop().catch(console.error);
        }
        scannerRef.current = null;
      }
    };
  }, [loadTasks]);

  // Automatically start the camera after a product is selected.
  useEffect(() => {
    if (!selectedTask || !autoStart) return;

    queueMicrotask(() => setAutoStart(false));
    queueMicrotask(() => void startScanner());
  }, [selectedTask, autoStart, startScanner]);

  const selectTask = (task: StaffTask) => {
    setSelectedTask(task);
    setMessage("");
    setResultType("");
    setFrameState("scanning");
    lastScannedBarcodeRef.current = null;
    taskMatchedRef.current = false;
    setAutoStart(true);
  };

  const stopCamera = async () => {
    const stopped = await stopScanner();

    if (stopped && taskMatchedRef.current) {
      setSelectedTask(null);
    }
  };

  const handleLogout = async () => {
    const stopped = await stopScanner();
    if (!stopped) return;

    await supabase.auth.signOut();
    router.replace("/staff/login");
    router.refresh();
  };

  return (
    <main className="min-h-screen bg-[#F7F5EE] px-4 py-8 text-[#173B2F]">
      <div className="mx-auto max-w-2xl">

        <header className="mb-8 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">PocketMart Scanner</h1>
            <p className="mt-1 text-sm text-[#6B756C]">
              Scan and verify products.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-xl border border-[#B6A58A] px-4 py-2 text-sm font-semibold"
          >
            Logout
          </button>
        </header>

        {selectedTask ? (
          <section className="rounded-2xl border border-[#B6A58A] bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold text-[#6B756C]">
              SCANNING PRODUCT
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {selectedTask.cart_items?.products?.name || "Product"}
            </h2>

            <p className="mt-1 text-sm text-[#6B756C]">
              Quantity: {selectedTask.cart_items?.quantity ?? "N/A"}
            </p>

            <div
              className="staff-scanner-frame mt-5"
              data-frame-state={frameState}
            >
              <div
                id="staff-barcode-reader"
                className="min-h-[100px] w-full"
              />
            </div>

            {starting && (
              <p className="mt-4 text-center font-semibold">
                Starting camera...
              </p>
            )}

            {scanning && (
              <p className="mt-4 text-center font-semibold text-[#355E3B]">
                Camera is ready. Point it at the product barcode.
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              {scanning ? (
                <button
                  onClick={() => void stopCamera()}
                  disabled={processing}
                  className="rounded-xl border border-[#B6A58A] px-5 py-3 font-semibold"
                >
                  Stop Camera
                </button>
              ) : (
                <button
                  onClick={startScanner}
                  disabled={starting || processing}
                  className="rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {starting ? "Starting..." : "Scan Again"}
                </button>
              )}

              <button
                onClick={async () => {
                  const stopped = await stopScanner();
                  if (!stopped) return;
                  setSelectedTask(null);
                  setMessage("");
                  setResultType("");
                }}
                className="rounded-xl border border-[#B6A58A] px-5 py-3 font-semibold"
              >
                Back to Products
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-[#B6A58A] bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Products to Collect</h2>

              <button
                onClick={() => {
                  setLoading(true);
                  void loadTasks();
                }}
                className="rounded-lg bg-[#F7F5EE] px-3 py-2 text-sm font-semibold"
              >
                Refresh
              </button>
            </div>

            {loading ? (
              <StaffTaskListSkeleton />
            ) : tasks.length === 0 ? (
              <p className="rounded-xl bg-[#F7F5EE] p-5 text-center">
                No accepted products yet. Accept a task from your staff
                dashboard first.
              </p>
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-[#B6A58A] p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="font-bold">
                          {task.cart_items?.products?.name || "Product"}
                        </h3>

                        <p className="mt-1 text-sm text-[#6B756C]">
                          Quantity: {task.cart_items?.quantity ?? "N/A"}
                        </p>

                        <p className="mt-1 text-xs font-semibold text-[#355E3B]">
                          ACCEPTED
                        </p>
                      </div>

                      <button
                        onClick={() => selectTask(task)}
                        className="rounded-xl bg-[#355E3B] px-5 py-3 font-semibold text-white"
                      >
                        Scan This Product
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {message && (
          <div
            ref={resultPanelRef}
            role="status"
            aria-live="polite"
            className={`mt-5 flex items-center gap-4 rounded-2xl border p-5 shadow-sm ${
              resultType === "success"
                ? "border-[#A8C8A6] bg-[#EAF4E8] text-[#245A35]"
                : resultType === "error"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-blue-200 bg-blue-50 text-blue-800"
            }`}
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl font-bold ${resultType === "success" ? "bg-[#D1E8CE]" : resultType === "error" ? "bg-red-100" : "bg-blue-100"}`}>
              {resultType === "success" ? "✓" : resultType === "error" ? "!" : "…" }
            </span>
            <span>
              <strong className="block text-base">
                {resultType === "success" ? "Product verified" : resultType === "error" ? "Verification needs attention" : "Checking barcode"}
              </strong>
              <span className="mt-1 block text-sm font-medium leading-6">{message}</span>
            </span>
          </div>
        )}

        <button
          onClick={() => router.push("/staff/dashboard")}
          className="mt-6 text-sm font-semibold text-[#355E3B] underline"
        >
          Back to Staff Dashboard
        </button>
      </div>
    </main>
  );
}
