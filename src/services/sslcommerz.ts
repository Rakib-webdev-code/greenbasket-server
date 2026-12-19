import { env } from '../config/env.js';
import { ApiError } from '../middleware/error-handler.js';

export interface PaymentCustomer {
  name: string;
  email: string;
  phone: string;
  address: string;
}

function gatewayBaseUrl(): string {
  return env.SSLC_IS_LIVE ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
}

export function assertSslPaymentConfigured(): void {
  paymentConfiguration();
}

function paymentConfiguration() {
  if (!env.SSLC_STORE_ID || !env.SSLC_STORE_PASSWORD || !env.SERVER_URL) {
    throw new ApiError(503, 'Online payment is not configured');
  }
  return { storeId: env.SSLC_STORE_ID, storePassword: env.SSLC_STORE_PASSWORD, serverUrl: env.SERVER_URL };
}

export async function initSslPayment(tranId: string, amount: number, customer: PaymentCustomer): Promise<string> {
  const config = paymentConfiguration();
  const form = new URLSearchParams({
    store_id: config.storeId,
    store_passwd: config.storePassword,
    total_amount: amount.toFixed(2),
    currency: 'BDT',
    tran_id: tranId,
    success_url: `${config.serverUrl}/api/payments/success`,
    fail_url: `${config.serverUrl}/api/payments/fail`,
    cancel_url: `${config.serverUrl}/api/payments/cancel`,
    ipn_url: `${config.serverUrl}/api/payments/ipn`,
    shipping_method: 'NO',
    product_name: 'GreenBasket groceries',
    product_category: 'Grocery',
    product_profile: 'general',
    cus_name: customer.name,
    cus_email: customer.email,
    cus_add1: customer.address,
    cus_city: 'Dhaka',
    cus_postcode: '1000',
    cus_country: 'Bangladesh',
    cus_phone: customer.phone,
  });
  const response = await fetch(`${gatewayBaseUrl()}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError(502, 'Could not start the payment');
  }
  const result = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {};
  if (!response.ok || result.status !== 'SUCCESS' || typeof result.GatewayPageURL !== 'string' || !result.GatewayPageURL) {
    if (typeof result.failedreason === 'string') console.error('SSLCommerz payment initialization failed:', result.failedreason);
    throw new ApiError(502, 'Could not start the payment');
  }
  return result.GatewayPageURL;
}

export async function validatePayment(valId: string): Promise<unknown> {
  const config = paymentConfiguration();
  const query = new URLSearchParams({
    val_id: valId,
    store_id: config.storeId,
    store_passwd: config.storePassword,
    v: '1',
    format: 'json',
  });
  const response = await fetch(`${gatewayBaseUrl()}/validator/api/validationserverAPI.php?${query.toString()}`);
  if (!response.ok) throw new ApiError(502, 'Could not validate the payment');
  return response.json() as Promise<unknown>;
}
