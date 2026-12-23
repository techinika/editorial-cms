"use client";

import React from "react";
import { Building2 } from "lucide-react";
import CompanySearchInput from "@/components/companies/CompanySearchInput";

interface EventScheduleSectionProps {
  location: string;
  onLocationChange: (v: string) => void;
  startDate: string;
  onStartDateChange: (v: string) => void;
  endDate: string;
  onEndDateChange: (v: string) => void;
  dateError: string | null;
  organizer: { id: string; name: string } | null;
  onOrganizerChange: (v: { id: string; name: string } | null) => void;
  contactPersonId: string;
  onContactPersonIdChange: (v: string) => void;
  authors: { id: string; name: string }[];
  inputClass: string;
}

export default function EventScheduleSection({
  location,
  onLocationChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  dateError,
  organizer,
  onOrganizerChange,
  contactPersonId,
  onContactPersonIdChange,
  authors,
  inputClass,
}: EventScheduleSectionProps) {
  return (
    <>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Location
        </label>
        <input
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          className={inputClass}
          placeholder="City, venue or 'Online'..."
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Start Date &amp; Time
          </label>
          <input
            type="datetime-local"
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            End Date &amp; Time
          </label>
          <input
            type="datetime-local"
            value={endDate}
            onChange={(e) => onEndDateChange(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      {dateError && <p className="text-xs text-red-600">{dateError}</p>}

      <div>
        <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1">
          <Building2 className="w-4 h-4" />
          Organizer (Company)
        </label>
        <CompanySearchInput value={organizer} onChange={onOrganizerChange} />
        <p className="text-xs text-gray-500 mt-1">
          Search for the hosting company. Leave empty if not applicable.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Contact Person
        </label>
        <select
          value={contactPersonId}
          onChange={(e) => onContactPersonIdChange(e.target.value)}
          className={inputClass}
        >
          <option value="">None...</option>
          {authors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
