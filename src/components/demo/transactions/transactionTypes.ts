export type TransactionStatus =
  | 'pending'
  | 'waiting_payment'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'expired';

export type PaymentMethodGroup =
  | 'qris'
  | 'virtual_account'
  | 'ewallet'
  | 'bank_transfer'
  | 'card'
  | 'pay_on_location';

export type VirtualAccountBank = 'BCA' | 'Mandiri' | 'BNI' | 'BRI' | 'Permata';
export type EWalletProvider = 'GoPay' | 'OVO' | 'DANA' | 'ShopeePay' | 'LinkAja';
export type PaymentPlanId = 'full' | 'dp' | 'booking_fee' | 'deposit' | 'pay_at_location' | 'survey_only';

export interface TransactionLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  meta?: string;
}

export interface ShippingMethodOption {
  id: string;
  label: string;
  eta: string;
  cost: number;
}

export interface VoucherDefinition {
  code: string;
  label: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
}

export interface PaymentPlanOption {
  id: PaymentPlanId;
  label: string;
  description: string;
  /** Fraction of total payable now (0..1), or fixedAmount if provided */
  ratio?: number;
  fixedAmount?: number;
  isUnpaidOnLocation?: boolean;
}

export interface DemoIndustryPaymentProfile {
  slug: string;
  checkoutTitle: string;
  ctaLabel: string;
  payNowButtonLabel: string;
  receiptTitle: string;
  allowedMethods: PaymentMethodGroup[];
  payOnLocationLabel?: string;
  payOnLocationNote?: string;
  paymentPlans: PaymentPlanOption[];
  supportsShipping: boolean;
  shippingOptions?: ShippingMethodOption[];
  vouchers?: VoucherDefinition[];
  taxLabel?: string;
  taxRate?: number; // e.g., 0.11 for 11%
  serviceFeeLabel?: string;
  serviceFeeAmount?: number;
  depositAmount?: number;
  depositLabel?: string;
  estimationDisclaimer?: string;
  postPaymentFeature?: 'warranty' | 'rental_agreement' | 'queue_ticket' | 'lms_unlock' | 'payment_schedule' | 'itinerary_pass' | 'standard';
}

export interface PricingBreakdown {
  subtotal: number;
  discount: number;
  voucherApplied?: string;
  shippingCost: number;
  taxAmount: number;
  taxLabel?: string;
  serviceFee: number;
  serviceFeeLabel?: string;
  depositAmount: number;
  depositLabel?: string;
  grossTotal: number;
  payableNow: number;
  remainingBalance: number;
  selectedPlan: PaymentPlanOption;
}

export interface PaymentInstructionData {
  methodGroup: PaymentMethodGroup;
  methodLabel: string;
  providerName: string;
  referenceCode: string;
  accountOrVaNumber?: string;
  qrPayload?: string;
  expiresAtIso: string;
  countdownSeconds: number;
  steps: string[];
  isPayOnLocation?: boolean;
}

export interface CustomerCheckoutInfo {
  fullName: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  notes?: string;
}

export interface DemoTransaction {
  id: string;
  demoSlug: string;
  demoNumber: number;
  businessName: string;
  categoryTitle: string;
  industryLabel: string;
  accentColor: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  status: TransactionStatus;
  title: string;
  receiptTitle: string;
  customer: CustomerCheckoutInfo;
  details: { label: string; value: string }[];
  lineItems: TransactionLineItem[];
  pricing: PricingBreakdown;
  paymentMethodGroup: PaymentMethodGroup;
  paymentMethodLabel: string;
  paymentProvider: string;
  instruction: PaymentInstructionData;
  transferProofFileName?: string;
  note?: string;
  estimationDisclaimer?: string;
  postPaymentFeature?: DemoIndustryPaymentProfile['postPaymentFeature'];
  queueNumber?: string;
}
