import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  APPOINTMENT_SESSIONS,
  AppointmentSessionId,
  ELANE_PRODUCTS,
  ElaneDemoBooking,
  ElaneProduct,
  formatDisplayDate,
  formatElanePrice,
  getDefaultAppointmentDate,
  getSimulatedSessionAvailability,
  getTodayDateString,
} from '../../data/elaneBoutique';
import { ElaneImage } from './ElaneImage';

interface ElaneRentalAppointmentPageProps {
  initialProductId?: string;
  initialSize?: string;
  bookedSlotsByDate: Record<string, AppointmentSessionId[]>;
  recentBookings: ElaneDemoBooking[];
  onConfirmBooking: (booking: ElaneDemoBooking) => void;
  onNavigate: (path: string) => void;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateStr(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export const ElaneRentalAppointmentPage: React.FC<
  ElaneRentalAppointmentPageProps
> = ({
  initialProductId,
  initialSize,
  bookedSlotsByDate,
  recentBookings,
  onConfirmBooking,
  onNavigate,
}) => {
  const rentalProducts = useMemo(
    () => ELANE_PRODUCTS.filter((p) => p.availableForRent && p.rentalPrice !== null),
    []
  );

  const defaultProduct: ElaneProduct =
    rentalProducts.find((p) => p.id === initialProductId) || rentalProducts[0];

  const todayStr = useMemo(() => getTodayDateString(), []);
  const defaultDateStr = useMemo(() => getDefaultAppointmentDate(), []);

  const initialParts = defaultDateStr.split('-').map((n) => parseInt(n, 10));
  const [viewYear, setViewYear] = useState(initialParts[0]);
  const [viewMonth, setViewMonth] = useState(initialParts[1] - 1); // 0-indexed
  const [selectedDate, setSelectedDate] = useState(defaultDateStr);

  const [selectedProductId, setSelectedProductId] = useState(defaultProduct.id);
  const selectedProduct =
    rentalProducts.find((p) => p.id === selectedProductId) || rentalProducts[0];

  const [selectedSize, setSelectedSize] = useState(
    initialSize && defaultProduct.sizes.includes(initialSize)
      ? initialSize
      : defaultProduct.sizes[0] || 'M'
  );

  const slotAvailability = useMemo(
    () => getSimulatedSessionAvailability(selectedDate, bookedSlotsByDate),
    [selectedDate, bookedSlotsByDate]
  );

  const firstOpenSession = useMemo(() => {
    return (
      APPOINTMENT_SESSIONS.find((s) => slotAvailability[s.id]?.available)?.id ||
      null
    );
  }, [slotAvailability]);

  const [selectedSessionId, setSelectedSessionId] =
    useState<AppointmentSessionId | null>(firstOpenSession);

  // Sync product/size if navigated from a specific PDP
  useEffect(() => {
    if (initialProductId) {
      const match = rentalProducts.find((p) => p.id === initialProductId);
      if (match) {
        setSelectedProductId(match.id);
        setSelectedSize(
          initialSize && match.sizes.includes(initialSize)
            ? initialSize
            : match.sizes[0] || 'M'
        );
      }
    }
  }, [initialProductId, initialSize, rentalProducts]);

  // Ensure selected session stays valid when date or booked slots change
  useEffect(() => {
    if (
      selectedSessionId &&
      slotAvailability[selectedSessionId]?.available
    ) {
      return;
    }
    setSelectedSessionId(firstOpenSession);
  }, [selectedDate, slotAvailability, selectedSessionId, firstOpenSession]);

  // Customer form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmedBooking, setConfirmedBooking] =
    useState<ElaneDemoBooking | null>(null);

  // Calendar grid computation
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, dateStr: toDateStr(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthHeading = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'en-US',
    { month: 'long', year: 'numeric' }
  );

  const todayParts = todayStr.split('-').map((n) => parseInt(n, 10));
  const isAtCurrentMonth =
    viewYear === todayParts[0] && viewMonth === todayParts[1] - 1;

  const handlePrevMonth = () => {
    if (isAtCurrentMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleProductChange = (nextId: string) => {
    setSelectedProductId(nextId);
    const nextProd = rentalProducts.find((p) => p.id === nextId);
    if (nextProd && !nextProd.sizes.includes(selectedSize)) {
      setSelectedSize(nextProd.sizes[0] || 'M');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedSessionId || !slotAvailability[selectedSessionId]?.available) {
      setErrorMessage(
        'Please choose an available appointment session for your selected date.'
      );
      return;
    }

    if (!fullName.trim() || !email.trim() || !whatsapp.trim()) {
      setErrorMessage(
        'Please enter your Full Name, Email, and WhatsApp Number to confirm your demo appointment.'
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    const sessionObj = APPOINTMENT_SESSIONS.find(
      (s) => s.id === selectedSessionId
    )!;

    const booking: ElaneDemoBooking = {
      reference: `ELN-APT-${Math.floor(100000 + Math.random() * 900000)}`,
      customerName: fullName.trim(),
      email: email.trim(),
      whatsapp: whatsapp.trim(),
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      productCode: selectedProduct.code,
      productImage: selectedProduct.primaryImage,
      selectedSize,
      appointmentDate: selectedDate,
      sessionId: sessionObj.id,
      sessionLabel: `${sessionObj.code} · ${sessionObj.label}`,
      sessionTime: sessionObj.timeRange,
      rentalPrice: selectedProduct.rentalPrice || 0,
      notes: notes.trim(),
      createdAt: new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    };

    onConfirmBooking(booking);
    setConfirmedBooking(booking);
  };

  const selectedSessionDef = APPOINTMENT_SESSIONS.find(
    (s) => s.id === selectedSessionId
  );

  // BOOKING CONFIRMATION VIEW
  if (confirmedBooking) {
    return (
      <div className="bg-[#F8F5EF] text-[#382B29] min-h-[75vh] py-14 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="bg-white border border-[#C7A46A] p-8 sm:p-12 space-y-8">
            <div className="text-center space-y-3 pb-6 border-b border-[#E8DFD2]">
              <div className="w-14 h-14 mx-auto bg-[#F8F5EF] border border-[#C7A46A] flex items-center justify-center text-[#6D263D]">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
                Rental Appointment Confirmation
              </p>
              <h1 className="font-heading text-3xl sm:text-4xl text-[#382B29]">
                Demo Booking Confirmed
              </h1>
              <p className="text-xs uppercase tracking-[0.16em] text-[#6D263D] font-medium">
                Booking Reference: {confirmedBooking.reference}
              </p>
            </div>

            {/* Required Exact Notice */}
            <div className="bg-[#F8F5EF] border-l-2 border-[#6D263D] px-5 py-4 text-sm text-[#382B29] font-medium">
              This is a demo booking. No real appointment has been created.
            </div>

            {/* Booking Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
              <div className="sm:col-span-4 aspect-[3/4] overflow-hidden border border-[#E8DFD2] bg-[#E8DFD2]">
                <ElaneImage
                  src={confirmedBooking.productImage}
                  alt={confirmedBooking.productName}
                  fallbackLabel={confirmedBooking.productName}
                  fallbackCode={confirmedBooking.productCode}
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <dl className="sm:col-span-8 space-y-3.5 text-sm">
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8DFD2]">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Booking Reference
                  </dt>
                  <dd className="font-medium text-[#382B29] tabular-nums">
                    {confirmedBooking.reference}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8DFD2]">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Customer Name
                  </dt>
                  <dd className="font-medium text-[#382B29]">
                    {confirmedBooking.customerName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8DFD2]">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Selected Product
                  </dt>
                  <dd className="font-medium text-[#382B29] text-right">
                    {confirmedBooking.productName} (Size {confirmedBooking.selectedSize})
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8DFD2]">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Appointment Date
                  </dt>
                  <dd className="font-medium text-[#382B29] text-right">
                    {formatDisplayDate(confirmedBooking.appointmentDate)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8DFD2]">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Appointment Session
                  </dt>
                  <dd className="font-medium text-[#6D263D] text-right tabular-nums">
                    {confirmedBooking.sessionLabel} ({confirmedBooking.sessionTime})
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8DFD2]">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Rental Price
                  </dt>
                  <dd className="font-heading text-xl text-[#6D263D] tabular-nums">
                    {formatElanePrice(confirmedBooking.rentalPrice)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[11px] uppercase tracking-[0.14em] text-[#382B29]/60">
                    Status
                  </dt>
                  <dd className="text-xs uppercase tracking-[0.16em] font-semibold text-[#6D263D]">
                    Demo Booking Confirmed
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setConfirmedBooking(null);
                  setFullName('');
                  setEmail('');
                  setWhatsapp('');
                  setNotes('');
                }}
                className="px-7 py-3.5 bg-[#6D263D] hover:bg-[#531C2E] text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Book Another Demo Slot
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/elane-boutique/shop')}
                className="px-7 py-3.5 border border-[#382B29] text-[#382B29] hover:bg-[#382B29] hover:text-white text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Continue Exploring Collection
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F5EF] text-[#382B29] min-h-[75vh]">
      {/* Page Header */}
      <section className="bg-white border-b border-[#E8DFD2] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#C7A46A] font-medium">
            Private Fitting Reservation · Dedicated Rental Flow
          </p>
          <h1 className="font-heading text-3xl sm:text-5xl text-[#382B29] mt-2">
            Rental Appointment Scheduling
          </h1>
          <p className="text-sm sm:text-base text-[#382B29]/70 mt-3 max-w-2xl leading-relaxed">
            Choose your preferred outfit, select an upcoming date, and reserve
            one of our three private daily boutique fitting sessions. Rental
            appointments remain separate from your online shopping bag.
          </p>
        </div>
      </section>

      {/* Main Scheduling Workspace */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-16">
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
          noValidate
        >
          {/* Left 7 Columns: Step 1 Date Picker + Step 2 3-Session Cards + Step 3 Form */}
          <div className="lg:col-span-7 space-y-8">
            {/* STEP 1: INTERACTIVE DATE PICKER */}
            <div className="bg-white border border-[#E8DFD2] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E8DFD2]">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                    Step 01
                  </p>
                  <h2 className="font-heading text-2xl text-[#382B29] flex items-center gap-2 mt-0.5">
                    <Calendar className="w-5 h-5 text-[#6D263D]" />
                    <span>Select Appointment Date</span>
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    disabled={isAtCurrentMonth}
                    aria-label="Previous month"
                    className={`p-2 border border-[#E8DFD2] transition-colors ${
                      isAtCurrentMonth
                        ? 'opacity-35 cursor-not-allowed'
                        : 'hover:border-[#6D263D] text-[#382B29]'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="min-w-[140px] text-center text-xs uppercase tracking-[0.14em] font-medium text-[#382B29]">
                    {monthHeading}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    aria-label="Next month"
                    className="p-2 border border-[#E8DFD2] hover:border-[#6D263D] text-[#382B29] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {WEEKDAY_LABELS.map((wd) => (
                  <div
                    key={wd}
                    className="text-[10px] uppercase tracking-[0.16em] text-[#382B29]/55 py-1"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (!cell.day || !cell.dateStr) {
                    return <div key={`empty-${idx}`} className="h-11" />;
                  }
                  const isPast = cell.dateStr < todayStr;
                  const isSelected = cell.dateStr === selectedDate;
                  const isToday = cell.dateStr === todayStr;

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      disabled={isPast}
                      onClick={() => setSelectedDate(cell.dateStr!)}
                      className={`h-11 text-xs tabular-nums border transition-colors flex flex-col items-center justify-center ${
                        isPast
                          ? 'bg-[#F8F5EF]/60 border-transparent text-[#382B29]/25 cursor-not-allowed line-through'
                          : isSelected
                          ? 'bg-[#6D263D] text-white border-[#6D263D] font-semibold'
                          : isToday
                          ? 'bg-[#F8F5EF] text-[#6D263D] border-[#C7A46A] font-medium hover:bg-[#6D263D]/10'
                          : 'bg-white text-[#382B29] border-[#E8DFD2] hover:border-[#6D263D]'
                      }`}
                    >
                      <span>{cell.day}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#382B29]/70">
                <span>
                  Selected Date:{' '}
                  <strong className="text-[#382B29]">
                    {formatDisplayDate(selectedDate)}
                  </strong>
                </span>
                <span className="text-[11px] text-[#382B29]/55">
                  Past dates are disabled
                </span>
              </div>
            </div>

            {/* STEP 2: EXACT 3 DAILY TIME SESSIONS AS SELECTABLE TIME CARDS */}
            <div className="bg-white border border-[#E8DFD2] p-6 sm:p-8 space-y-5">
              <div className="pb-4 border-b border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Step 02
                </p>
                <h2 className="font-heading text-2xl text-[#382B29] flex items-center gap-2 mt-0.5">
                  <Clock className="w-5 h-5 text-[#6D263D]" />
                  <span>Choose Daily Fitting Session</span>
                </h2>
                <p className="text-xs text-[#382B29]/65 mt-1">
                  Showing simulated session availability for{' '}
                  <strong>{formatDisplayDate(selectedDate)}</strong>. Selecting
                  a different date updates available time cards.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {APPOINTMENT_SESSIONS.map((session) => {
                  const status = slotAvailability[session.id];
                  const isAvailable = status?.available ?? true;
                  const isSelected =
                    isAvailable && selectedSessionId === session.id;

                  return (
                    <button
                      key={session.id}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => setSelectedSessionId(session.id)}
                      className={`text-left p-5 border transition-all flex flex-col justify-between gap-3 ${
                        !isAvailable
                          ? 'bg-[#F8F5EF] border-[#E8DFD2] opacity-55 cursor-not-allowed'
                          : isSelected
                          ? 'bg-[#6D263D] text-white border-[#6D263D]'
                          : 'bg-white text-[#382B29] border-[#E8DFD2] hover:border-[#6D263D]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] uppercase tracking-[0.2em] font-semibold ${
                              isSelected ? 'text-[#C7A46A]' : 'text-[#C7A46A]'
                            }`}
                          >
                            {session.code}
                          </span>
                          <span
                            className={`text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 border ${
                              !isAvailable
                                ? 'border-[#382B29]/25 text-[#382B29]/60'
                                : isSelected
                                ? 'border-white/40 text-white'
                                : 'border-[#6D263D]/35 text-[#6D263D]'
                            }`}
                          >
                            {isAvailable
                              ? 'Available'
                              : status.reason === 'booked-this-visit'
                              ? 'Booked (Demo)'
                              : 'Unavailable'}
                          </span>
                        </div>

                        <p
                          className={`font-heading text-xl tabular-nums ${
                            isSelected ? 'text-white' : 'text-[#382B29]'
                          }`}
                        >
                          {session.timeRange}
                        </p>

                        <p
                          className={`text-xs font-medium ${
                            isSelected ? 'text-[#F8F5EF]' : 'text-[#382B29]/80'
                          }`}
                        >
                          {session.label}
                        </p>
                      </div>

                      <p
                        className={`text-[11px] leading-relaxed ${
                          isSelected ? 'text-[#F8F5EF]/80' : 'text-[#382B29]/60'
                        }`}
                      >
                        {session.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-start gap-2.5 bg-[#F8F5EF] border border-[#E8DFD2] p-3.5 text-[11px] text-[#382B29]/70">
                <Info className="w-4 h-4 text-[#C7A46A] shrink-0 mt-0.5" />
                <span>
                  Session availability above is simulated in frontend memory for
                  this demo showcase (not connected to a live scheduling
                  backend). Confirming a demo booking will immediately mark that
                  slot as booked during your current visit.
                </span>
              </div>
            </div>

            {/* STEP 3: CUSTOMER & OUTFIT DETAILS FORM */}
            <div className="bg-white border border-[#E8DFD2] p-6 sm:p-8 space-y-6">
              <div className="pb-4 border-b border-[#E8DFD2]">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Step 03
                </p>
                <h2 className="font-heading text-2xl text-[#382B29] mt-0.5">
                  Appointment &amp; Guest Details
                </h2>
              </div>

              {errorMessage && (
                <div className="bg-[#6D263D]/10 border border-[#6D263D] px-4 py-3 text-xs text-[#6D263D]">
                  {errorMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* Selected Product Dropdown */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="elane-apt-product"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    Selected Product (Rental Eligible) *
                  </label>
                  <select
                    id="elane-apt-product"
                    value={selectedProduct.id}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                  >
                    {rentalProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.categoryLabel} (
                        {formatElanePrice(p.rentalPrice || 0)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Size */}
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium">
                    Selected Size *
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`min-w-[48px] px-4 py-2 text-xs uppercase tracking-[0.14em] border transition-colors ${
                          selectedSize === sz
                            ? 'bg-[#382B29] text-white border-[#382B29]'
                            : 'bg-[#F8F5EF] text-[#382B29] border-[#E8DFD2] hover:border-[#6D263D]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Full Name */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="elane-apt-name"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    Full Name *
                  </label>
                  <input
                    id="elane-apt-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Natasha Tanuwijaya"
                    className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                  />
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="elane-apt-email"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    Email *
                  </label>
                  <input
                    id="elane-apt-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                  />
                </div>

                {/* WhatsApp */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="elane-apt-wa"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    WhatsApp Number *
                  </label>
                  <input
                    id="elane-apt-wa"
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="e.g. 0812-0000-0000"
                    className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                  />
                </div>

                {/* Readonly Date & Time Display */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="elane-apt-date-ro"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    Appointment Date
                  </label>
                  <input
                    id="elane-apt-date-ro"
                    type="text"
                    readOnly
                    value={formatDisplayDate(selectedDate)}
                    className="w-full px-4 py-3 bg-[#E8DFD2]/45 border border-[#E8DFD2] text-xs text-[#382B29] font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="elane-apt-time-ro"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    Appointment Time
                  </label>
                  <input
                    id="elane-apt-time-ro"
                    type="text"
                    readOnly
                    value={
                      selectedSessionDef
                        ? `${selectedSessionDef.code} · ${selectedSessionDef.timeRange}`
                        : 'No available session on this date'
                    }
                    className="w-full px-4 py-3 bg-[#E8DFD2]/45 border border-[#E8DFD2] text-xs text-[#6D263D] font-medium"
                  />
                </div>

                {/* Additional Notes */}
                <div className="sm:col-span-2 space-y-1.5">
                  <label
                    htmlFor="elane-apt-notes"
                    className="block text-[11px] uppercase tracking-[0.16em] text-[#382B29]/80 font-medium"
                  >
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    id="elane-apt-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Event date, heel height preference, or styling notes for your fitting"
                    className="w-full px-4 py-3 bg-[#F8F5EF] border border-[#E8DFD2] text-sm text-[#382B29] focus:outline-none focus:border-[#6D263D]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Live Rental Summary & Confirm Button */}
          <aside className="lg:col-span-5 space-y-6 sticky top-32">
            <div className="bg-white border border-[#E8DFD2] p-6 sm:p-8 space-y-6">
              <h2 className="font-heading text-2xl text-[#382B29] pb-4 border-b border-[#E8DFD2]">
                Appointment Summary
              </h2>

              <div className="flex items-start gap-4">
                <div className="w-20 aspect-[3/4] border border-[#E8DFD2] shrink-0 overflow-hidden bg-[#E8DFD2]">
                  <ElaneImage
                    src={selectedProduct.primaryImage}
                    alt={selectedProduct.name}
                    compactFallback
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#C7A46A]">
                    {selectedProduct.categoryLabel}
                  </p>
                  <h3 className="font-heading text-xl text-[#382B29] leading-snug">
                    {selectedProduct.name}
                  </h3>
                  <p className="text-xs text-[#382B29]/65">
                    Code: {selectedProduct.code} · Size: <strong>{selectedSize}</strong>
                  </p>
                </div>
              </div>

              <dl className="space-y-3 pt-4 border-t border-[#E8DFD2] text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#382B29]/65">Fitting Date</dt>
                  <dd className="font-medium text-[#382B29] text-right">
                    {formatDisplayDate(selectedDate)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#382B29]/65">Session Time</dt>
                  <dd className="font-medium text-[#6D263D] text-right tabular-nums">
                    {selectedSessionDef
                      ? `${selectedSessionDef.code} (${selectedSessionDef.timeRange})`
                      : 'Select an open slot'}
                  </dd>
                </div>
                <div className="flex justify-between items-baseline pt-4 border-t border-[#E8DFD2]">
                  <dt className="text-xs uppercase tracking-[0.16em] font-medium text-[#382B29]">
                    Rental Price
                  </dt>
                  <dd className="font-heading text-2xl text-[#6D263D] tabular-nums">
                    {formatElanePrice(selectedProduct.rentalPrice || 0)}
                  </dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={!selectedSessionId}
                className={`w-full py-4 px-6 text-xs uppercase tracking-[0.18em] font-medium transition-colors ${
                  selectedSessionId
                    ? 'bg-[#6D263D] hover:bg-[#531C2E] text-white'
                    : 'bg-[#E8DFD2] text-[#382B29]/45 cursor-not-allowed'
                }`}
              >
                Confirm Appointment
              </button>

              <p className="text-[11px] text-[#382B29]/60 leading-relaxed">
                Frontend demo simulation only. Clicking Confirm Appointment
                creates an in-memory booking confirmation for this preview.
              </p>
            </div>

            {/* Session Activity List (if user booked during this visit) */}
            {recentBookings.length > 0 && (
              <div className="bg-white border border-[#E8DFD2] p-6 space-y-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#C7A46A] font-medium">
                  Demo Bookings This Session ({recentBookings.length})
                </p>
                <ul className="space-y-2.5 text-xs">
                  {recentBookings.map((bk) => (
                    <li
                      key={bk.reference}
                      className="pb-2.5 border-b border-[#E8DFD2] last:border-b-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-[#382B29]">
                          {bk.productName}
                        </p>
                        <p className="text-[11px] text-[#382B29]/60 tabular-nums">
                          {bk.appointmentDate} · {bk.sessionTime}
                        </p>
                      </div>
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[#6D263D] font-medium">
                        {bk.reference}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </form>
      </section>
    </div>
  );
};
