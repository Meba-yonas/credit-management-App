export interface SaleItem {
  name: string;
  quantity?: number;
  price?: number;
}

export interface Sale {
  id: string;
  customer: string;
  phone: string | null;
  amount: number;
  paidAmount?: number;
  isCredit: boolean;
  timestamp: any;
  date?: Date; // Explicit date field for better control
  items?: SaleItem[]; // Items/products sold
  shopId: string;
}
