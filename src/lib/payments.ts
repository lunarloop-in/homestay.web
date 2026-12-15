import crypto from "crypto";

export interface PaymentIntentResult {
  provider: "UPI_QR" | "RAZORPAY";
  ready: boolean;
  amountINR: number;
  orderId?: string;
  keyId?: string;
  message?: string;
}

export interface PaymentGatewayAdapter {
  createAdvanceOrder(params: {
    bookingCodeHint: string;
    amountINR: number;
    propertyName: string;
  }): Promise<PaymentIntentResult>;
  verifySignature(params: {
    orderId: string;
    paymentId: string;
    signature: string;
  }): boolean;
}

/**
 * Clean Razorpay provider interface ready for RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET.
 * Online bookings default to immediate 20% UPI QR while Razorpay stays pluggable.
 */
export const razorpayAdapter: PaymentGatewayAdapter = {
  async createAdvanceOrder(params) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return {
        provider: "RAZORPAY",
        ready: false,
        amountINR: params.amountINR,
        message:
          "Razorpay API keys are not configured yet. Please complete the 20% advance via UPI QR.",
      };
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount: Math.round(params.amountINR * 100),
        currency: "INR",
        receipt: params.bookingCodeHint,
        notes: {
          property: params.propertyName,
          type: "20_PERCENT_ADVANCE",
        },
      }),
    });

    if (!response.ok) {
      return {
        provider: "RAZORPAY",
        ready: false,
        amountINR: params.amountINR,
        message: "Unable to initialize Razorpay order. Use UPI QR instead.",
      };
    }

    const data = (await response.json()) as { id: string };
    return {
      provider: "RAZORPAY",
      ready: true,
      amountINR: params.amountINR,
      orderId: data.id,
      keyId,
    };
  },

  verifySignature({ orderId, paymentId, signature }) {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) return false;
    const expected = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    return expected === signature;
  },
};
