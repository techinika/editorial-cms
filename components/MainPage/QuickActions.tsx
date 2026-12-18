"use client";

import React from "react";
import { AuthResult } from "@/lib/auth";
import QuickActionsBar from "@/components/QuickActionsBar";

interface QuickActionsProps {
  user?: AuthResult;
}

export default function QuickActions({ user }: QuickActionsProps) {
  return <QuickActionsBar user={user} className="mb-8" />;
}
