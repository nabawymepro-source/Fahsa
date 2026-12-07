export type Test = {
  id: string;
  code: string;
  name_ar: string;
  name_en: string | null;
  kind: 'lab' | 'radiology';
  prep_ar: string | null;
  popular: boolean;
  /** cheapest active price in the area, for "من ١٥٠ ج" hints */
  from_egp?: number | null;
  /** price per lab id, to work out a package's cheapest total */
  by_lab?: Record<string, number>;
};

/** A ready-made bundle of tests booked in one tap. */
export type Package = {
  id: string;
  name_ar: string;
  desc_ar: string;
  test_ids: string[];
  /** cheapest total at one lab that does all of them, null when no lab does */
  from_egp: number | null;
};

export type LabQuote = {
  lab_id: string;
  name_ar: string;
  address_ar: string | null;
  hours_ar: string | null;
  home_visit: boolean;
  total_egp: number;
  result_hours: number;
  /** Average stars from customers, null when nobody rated yet. */
  avg_stars?: number | null;
  reviews?: number;
};

export type LabItem = { test_id: string; name_ar: string; price_egp: number; result_hours: number; prep_ar: string | null };

export type Relation = 'self' | 'spouse' | 'child' | 'parent' | 'other';

export type Member = {
  id: string;
  full_name: string;
  relation: Relation;
  birth_date: string | null;
  sex: 'male' | 'female' | null;
};

export type BookingStatus = 'pending_payment' | 'paid' | 'checked_in' | 'completed' | 'cancelled' | 'refunded';

export type Booking = {
  id: string;
  code: string;
  status: BookingStatus;
  total_egp: number;
  /** Paid online to book (Labby's fee); the rest is paid at the lab. Null on older full-prepay bookings. */
  deposit_egp: number | null;
  /** When the customer tapped «حوّلت». */
  payment_claimed_at: string | null;
  created_at: string;
  hold_until: string;
  visit_at: string | null;
  home_visit: boolean;
  home_address: string | null;
  /** The customer's own rating of this visit, if any. */
  my_stars?: number | null;
  lab: { id: string; name_ar: string; address_ar: string | null };
  member: { id: string; full_name: string };
  items: { name_ar: string; price_egp: number; result_hours: number; prep_ar: string | null }[];
};

export type PaymentMethod = 'instapay' | 'wallet' | 'card';

export type VisitChoice = { visit_at: string | null; home_visit: boolean; home_address: string | null };

export const RELATION_AR: Record<Relation, string> = {
  self: 'أنا',
  spouse: 'زوج/زوجة',
  child: 'ابن/بنت',
  parent: 'أب/أم',
  other: 'تاني',
};

export const STATUS_AR: Record<BookingStatus, string> = {
  pending_payment: 'مستني الدفع',
  paid: 'مؤكد',
  checked_in: 'اتعمل الفحص',
  completed: 'النتيجة جاهزة',
  cancelled: 'اتلغى',
  refunded: 'الفلوس رجعت',
};

export type ResultItem = {
  id: string;
  created_at: string;
  member_id: string;
  file_path: string | null;
  code: string;
  lab_name: string;
  tests: string[];
};

export type AppNotification = {
  id: string;
  kind: 'result_ready' | 'payment_confirmed' | 'booking_expired' | string;
  title_ar: string;
  body_ar: string | null;
  booking_id: string | null;
  read_at: string | null;
  created_at: string;
};
