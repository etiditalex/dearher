"use client";
import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";

export function isPhoneWrite() {
  return typeof window !== "undefined" && window.innerWidth <= 760;
}

export function MobileWriteSheet({
  label,
  value,
  placeholder = "Write here…",
  onChange,
  onClose,
}) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const field = ref.current;
    field?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("dhWriting");
    const onKey = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.body.classList.remove("dhWriting");
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="dhWriteSheet"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dhWriteCard">
        <div className="dhWriteHead">
          <strong>{label}</strong>
          <button type="button" onClick={onClose}>
            Done
          </button>
        </div>
        <textarea
          ref={ref}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>,
    document.body,
  );
}
