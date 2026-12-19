export type WompiStatus =
  | "PENDING"
  | "APPROVED"
  | "DECLINED"
  | "VOIDED"
  | "ERROR";

export type LegalIdType = "CC" | "CE" | "NIT" | "PP" | "TI" | "DNI" | "OTHER";

export type CheckoutPayload = {
  amountPesos: number;
  description?: string;
  fullName: string;
  email: string;
  phone: string;
  legalId: string;
  legalIdType: LegalIdType;
};

export type PaymentRecord = {
  reference: string;
  amountInCents: number;
  currency: "COP";
  description: string;
  customer: {
    fullName: string;
    email: string;
    phone?: string;
    legalId?: string;
    legalIdType?: LegalIdType;
  };
  status: WompiStatus;
  transactionId?: string;
  paymentMethodType?: string;
  statusMessage?: string;
  declineTitle?: string;
  declineDetail?: string;
  declineCategory?: string;
  declineCode?: string | null;
  performedBy?: string;
  operation?: string;
  createdAt: string;
  updatedAt: string;
};

export type WompiTransaction = {
  id: string;
  amount_in_cents: number;
  reference: string;
  customer_email?: string;
  currency: string;
  payment_method_type?: string;
  status: WompiStatus;
  status_message?: string;
  processor_response_code?: string;
  created_at?: string;
  finalized_at?: string | null;
  payment_method?: {
    type?: string;
    extra?: {
      brand?: string;
      last_four?: string;
      card_holder?: string;
      processor_response_code?: string;
      external_identifier?: string;
      is_three_ds?: boolean;
      three_ds_auth_type?: string;
      three_ds_auth?: {
        current_step?: string;
        current_step_status?: string;
      };
    };
  };
};

export type WompiEvent = {
  event: string;
  data: {
    transaction?: WompiTransaction;
    [key: string]: unknown;
  };
  environment?: string;
  signature?: {
    properties?: string[];
    checksum?: string;
  };
  timestamp: number;
  sent_at?: string;
};
