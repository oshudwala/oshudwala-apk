import { useState, useEffect, useMemo, useCallback } from 'react';
import { doctorService } from '../services/api/doctorService';
import { appointmentService } from '../services/api/appointmentService';

export const formatMinTo12h = (mins) => {
  const n = Number(mins);
  if (!Number.isFinite(n)) return '';
  const h24 = Math.floor(n / 60) % 24;
  const m = n % 60;
  const p = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${p}`;
};

export const buildUpcomingDays = (count = 14, schedules = [], exceptions = []) => {
  const days = [];
  const activeSchedules = Array.isArray(schedules)
    ? schedules.filter((s) => s?.isActive !== false)
    : [];
  const hasSpecificRules = activeSchedules.length > 0;
  const leaveDates = new Set(
    (Array.isArray(exceptions) ? exceptions : [])
      .filter((e) => e?.type === 'LEAVE' && e?.exceptionDate)
      .map((e) => String(e.exceptionDate).slice(0, 10))
  );

  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const [yy, mm, dd] = iso.split('-').map(Number);
    const utcObj = new Date(Date.UTC(yy, mm - 1, dd));
    const dow = utcObj.getUTCDay();
    const wom = Math.ceil(dd / 7);

    let isAvailable = true;
    if (leaveDates.has(iso)) {
      isAvailable = false;
    } else if (hasSpecificRules) {
      isAvailable = activeSchedules.some((s) => {
        if (s.validFrom && String(s.validFrom).slice(0, 10) > iso) return false;
        if (s.validTo && String(s.validTo).slice(0, 10) < iso) return false;
        if (s.recurrenceType === 'DAILY') return true;
        if (s.recurrenceType === 'SPECIFIC_DATE') {
          return String(s.specificDate || '').slice(0, 10) === iso;
        }
        if (s.recurrenceType === 'MONTHLY_WEEK_DAY') {
          return Number(s.dayOfWeek) === dow && Number(s.weekOfMonth) === wom;
        }
        return Number(s.dayOfWeek) === dow;
      });
    }

    days.push({
      iso,
      dayOfWeek: dow,
      isAvailable,
      isToday: i === 0,
      label:
        i === 0
          ? 'Today'
          : i === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dateNum: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    });
  }
  return days;
};

export const isSlotOpen = (slot) => {
  if (!slot) return false;
  if (slot.status && slot.status !== 'OPEN') return false;
  const remaining =
    slot.availableCapacity != null
      ? Number(slot.availableCapacity)
      : Number(slot.capacity || 0) - Number(slot.bookedCount || 0);
  return remaining > 0;
};

/**
 * Shared live clinic -> date -> schedule session -> backend slot -> serial queue hook
 * Mirrors WebApp BookAppointmentPage backend integration (/schedules/slots, /schedules/pharmacy-doctor, /appointments/queue).
 */
export function useDoctorBookingSlots(activeChamber, selectedDateIso, onAutoSelectDate) {
  const pdId = activeChamber?.id || null;

  const [rawSchedules, setRawSchedules] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [slots, setSlots] = useState([]);
  const [liveQueue, setLiveQueue] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const effectiveSchedules = useMemo(() => {
    if (rawSchedules.length > 0) return rawSchedules;
    return Array.isArray(activeChamber?.schedules) ? activeChamber.schedules : [];
  }, [rawSchedules, activeChamber]);

  const upcomingDays = useMemo(
    () => buildUpcomingDays(14, effectiveSchedules, exceptions),
    [effectiveSchedules, exceptions]
  );

  // Fetch recurring schedule rules + exceptions once per chamber change
  useEffect(() => {
    let active = true;
    setRawSchedules(Array.isArray(activeChamber?.schedules) ? activeChamber.schedules : []);
    setExceptions([]);
    setSelectedSession(null);
    setSelectedSlot(null);

    if (!pdId) return undefined;

    doctorService
      .getDoctorSchedules(pdId)
      .then((res) => {
        if (!active) return;
        const schList = Array.isArray(res?.schedules) ? res.schedules : [];
        const excList = Array.isArray(res?.exceptions) ? res.exceptions : [];
        if (schList.length > 0) setRawSchedules(schList);
        setExceptions(excList);

        if (typeof onAutoSelectDate === 'function') {
          const nextDays = buildUpcomingDays(
            14,
            schList.length > 0 ? schList : activeChamber?.schedules || [],
            excList
          );
          const curDay = nextDays.find((d) => d.iso === selectedDateIso);
          if (!curDay || !curDay.isAvailable) {
            const firstOpen = nextDays.find((d) => d.isAvailable) || nextDays[0];
            if (firstOpen && firstOpen.iso !== selectedDateIso) {
              onAutoSelectDate(firstOpen.iso);
            }
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [pdId]);

  const refreshSlotsAndQueue = useCallback(
    async (showSpinner = true) => {
      if (!pdId || !selectedDateIso) {
        setSlots([]);
        setLiveQueue(null);
        setSelectedSlot(null);
        return;
      }

      if (showSpinner) setLoadingSlots(true);
      try {
        const [slotsRes, queueRes, schRes] = await Promise.all([
          doctorService.getDoctorSlots(pdId, { date: selectedDateIso }),
          appointmentService.getLiveQueue(pdId, selectedDateIso).catch(() => null),
          rawSchedules.length === 0
            ? doctorService.getDoctorSchedules(pdId).catch(() => null)
            : Promise.resolve(null),
        ]);

        const slotList = Array.isArray(slotsRes) ? slotsRes : [];
        setSlots(slotList);
        setLiveQueue(queueRes || null);

        const schPool =
          (schRes?.schedules?.length ? schRes.schedules : null) || effectiveSchedules;
        if (schRes?.schedules?.length) setRawSchedules(schRes.schedules);
        if (schRes?.exceptions?.length) setExceptions(schRes.exceptions);

        const [yy, mm, dd] = selectedDateIso.split('-').map(Number);
        const dObj = new Date(Date.UTC(yy, mm - 1, dd));
        const dow = dObj.getUTCDay();
        const wom = Math.ceil(dd / 7);

        const matchedSessions = schPool
          .filter((s) => {
            if (s.isActive === false) return false;
            if (s.validFrom && String(s.validFrom).slice(0, 10) > selectedDateIso) return false;
            if (s.validTo && String(s.validTo).slice(0, 10) < selectedDateIso) return false;
            if (s.recurrenceType === 'DAILY') return true;
            if (s.recurrenceType === 'SPECIFIC_DATE') {
              return String(s.specificDate || '').slice(0, 10) === selectedDateIso;
            }
            if (s.recurrenceType === 'MONTHLY_WEEK_DAY') {
              return Number(s.dayOfWeek) === dow && Number(s.weekOfMonth) === wom;
            }
            return Number(s.dayOfWeek) === dow;
          })
          .sort((a, b) => (a.startMinute || 0) - (b.startMinute || 0))
          .map((s) => ({
            id: s.id,
            startMinute: Number(s.startMinute),
            endMinute: Number(s.endMinute),
            label: `${formatMinTo12h(s.startMinute)} – ${formatMinTo12h(s.endMinute)}`,
          }));

        setDaySessions(matchedSessions);
        const firstSess = matchedSessions[0] || null;
        setSelectedSession(firstSess);

        const matchedOpenSlot =
          (firstSess &&
            slotList.find(
              (s) =>
                isSlotOpen(s) &&
                s.startMinute >= firstSess.startMinute &&
                s.startMinute < firstSess.endMinute
            )) ||
          slotList.find(isSlotOpen) ||
          null;
        setSelectedSlot(matchedOpenSlot);
      } finally {
        if (showSpinner) setLoadingSlots(false);
      }
    },
    [pdId, selectedDateIso, rawSchedules.length, effectiveSchedules]
  );

  const [daySessions, setDaySessions] = useState([]);

  useEffect(() => {
    refreshSlotsAndQueue(true);
  }, [refreshSlotsAndQueue]);

  const handleSelectSession = useCallback(
    (sess) => {
      setSelectedSession(sess);
      const picked =
        slots.find(
          (s) =>
            isSlotOpen(s) &&
            s.startMinute >= sess.startMinute &&
            s.startMinute < sess.endMinute
        ) ||
        slots.find(isSlotOpen) ||
        null;
      setSelectedSlot(picked);
    },
    [slots]
  );

  const visibleTimeSlots = useMemo(() => {
    const sorted = [...slots].sort((a, b) => Number(a.startMinute) - Number(b.startMinute));
    if (!selectedSession) return sorted;
    const inSession = sorted.filter(
      (s) =>
        Number(s.startMinute) >= selectedSession.startMinute &&
        Number(s.startMinute) < selectedSession.endMinute
    );
    return inSession.length > 0 ? inSession : sorted;
  }, [slots, selectedSession]);

  const activeAppointments = useMemo(() => {
    const list = liveQueue?.appointments || [];
    return list.filter((a) => a.status !== 'CANCELLED' && Number(a.tokenNumber) > 0);
  }, [liveQueue]);

  const waitingCount = useMemo(
    () =>
      activeAppointments.filter((a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN').length,
    [activeAppointments]
  );

  const nextSerialNumber = useMemo(() => {
    if (liveQueue && typeof liveQueue.lastTokenIssued === 'number') {
      return liveQueue.lastTokenIssued + 1;
    }
    return activeAppointments.length + 1;
  }, [liveQueue, activeAppointments]);

  const currentServingToken = liveQueue?.currentTokenNumber || null;

  return {
    upcomingDays,
    daySessions,
    selectedSession,
    handleSelectSession,
    slots,
    visibleTimeSlots,
    selectedSlot,
    setSelectedSlot,
    loadingSlots,
    liveQueue,
    waitingCount,
    nextSerialNumber,
    currentServingToken,
    refreshSlotsAndQueue,
  };
}

export default useDoctorBookingSlots;
