"use client";

import React from "react";
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  Clock,
  FileText,
  Image,
  Lightbulb,
  Link2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Plus,
  Shield,
  Tag,
  Video,
  Zap,
} from "lucide-react";
import type { NavIconKey } from "@/lib/navigation";

export function NavIcon({
  name,
  className = "w-4 h-4",
}: {
  name: NavIconKey;
  className?: string;
}) {
  switch (name) {
    case "articles":
      return <FileText className={className} />;
    case "create":
      return <Plus className={className} />;
    case "ideas":
      return <Lightbulb className={className} />;
    case "pending":
      return <Clock className={className} />;
    case "stats":
      return <BarChart3 className={className} />;
    case "bytes":
      return <Zap className={className} />;
    case "videos":
      return <Video className={className} />;
    case "events":
      return <Calendar className={className} />;
    case "matches":
      return <Link2 className={className} />;
    case "assets":
      return <Image className={className} />;
    case "categories":
      return <Tag className={className} />;
    case "comments":
      return <MessageCircle className={className} />;
    case "partners":
      return <Building2 className={className} />;
    case "companies":
      return <Briefcase className={className} />;
    case "ads":
      return <Megaphone className={className} />;
    case "queries":
      return <MessageSquare className={className} />;
    case "authors":
      return <Shield className={className} />;
  }
}
