"use client";

import { useState, useEffect, useCallback } from "react";
import { BannerAd, BannerAdFormData, BannerType, BannerLocation } from "@/types/banner-ad";
import { TopBanner, TopBannerFormData } from "@/types/top-banner";
import { useToast } from "@/components/Toast";
import supabase from "@/supabase/supabase";

export type AdsTabType = "banner_ads" | "top_banners";

export function useAdsPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<AdsTabType>("banner_ads");

  const [ads, setAds] = useState<BannerAd[]>([]);
  const [adsLoading, setAdsLoading] = useState(true);
  const [adsPage, setAdsPage] = useState(0);
  const [adsHasMore, setAdsHasMore] = useState(false);
  const [adsSearchQuery, setAdsSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState<BannerLocation | "">("");
  const [typeFilter, setTypeFilter] = useState<BannerType | "">("");

  const [topBanners, setTopBanners] = useState<TopBanner[]>([]);
  const [topBannersLoading, setTopBannersLoading] = useState(true);
  const [topBannersSearchQuery, setTopBannersSearchQuery] = useState("");

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingAd, setEditingAd] = useState<BannerAd | null>(null);
  const [editingTopBanner, setEditingTopBanner] = useState<TopBanner | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingAd, setDeletingAd] = useState<BannerAd | TopBanner | null>(null);
  const [deleteType, setDeleteType] = useState<"banner_ad" | "top_banner">("banner_ad");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAds = useCallback(
    async (targetPage = 0, replace = true, filters?: { location?: string; banner_type?: string }) => {
      setAdsLoading(true);
      try {
        const qs = new URLSearchParams({ page: String(targetPage), limit: "20" });
        if (filters?.location) qs.set("location", filters.location);
        if (filters?.banner_type) qs.set("banner_type", filters.banner_type);
        const res = await fetch(`/api/ads?${qs.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setAds((prev) => (replace ? data.ads || [] : [...prev, ...(data.ads || [])]));
        setAdsHasMore(Boolean(data.hasMore));
        setAdsPage(targetPage);
      } finally {
        setAdsLoading(false);
      }
    },
    [],
  );

  const loadTopBanners = useCallback(async () => {
    setTopBannersLoading(true);
    try {
      const res = await fetch("/api/top-banners");
      if (!res.ok) return;
      const data = await res.json();
      setTopBanners(data.banners || []);
    } finally {
      setTopBannersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "banner_ads") {
      const filters: { location?: string; banner_type?: string } = {};
      if (locationFilter) filters.location = locationFilter;
      if (typeFilter) filters.banner_type = typeFilter;
      void loadAds(0, true, filters);

      const channel = supabase
        .channel("banner_ads_changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "banner_ads" }, () => {
          void loadAds(0, true, filters);
        })
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    } else {
      void loadTopBanners();
      const channel = supabase
        .channel("top_banner_changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "top_banner" }, () => {
          void loadTopBanners();
        })
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [activeTab, locationFilter, typeFilter, loadAds, loadTopBanners]);

  useEffect(() => {
    setLocationFilter("");
    setTypeFilter("");
    setAdsSearchQuery("");
    setTopBannersSearchQuery("");
  }, [activeTab]);

  const handleAdsSearch = useCallback(
    async (query: string) => {
      setAdsSearchQuery(query);
      if (!query.trim()) {
        const filters: { location?: string; banner_type?: string } = {};
        if (locationFilter) filters.location = locationFilter;
        if (typeFilter) filters.banner_type = typeFilter;
        void loadAds(0, true, filters);
        return;
      }
      if (locationFilter || typeFilter) {
        setLocationFilter("");
        setTypeFilter("");
        return;
      }
      const res = await fetch("/api/ads?page=0&limit=50");
      if (!res.ok) return;
      const data = await res.json();
      const q = query.toLowerCase();
      setAds(
        ((data.ads || []) as BannerAd[]).filter(
          (ad) =>
            ad.title.toLowerCase().includes(q) ||
            ad.description?.toLowerCase().includes(q) ||
            ad.link_url.toLowerCase().includes(q),
        ),
      );
    },
    [loadAds, locationFilter, typeFilter],
  );

  const handleTopBannersSearch = useCallback(
    async (query: string) => {
      setTopBannersSearchQuery(query);
      if (!query.trim()) {
        void loadTopBanners();
        return;
      }
      const q = query.toLowerCase();
      setTopBanners((prev) =>
        prev.filter((b) => b.title.toLowerCase().includes(q) || b.content.toLowerCase().includes(q)),
      );
    },
    [loadTopBanners],
  );

  const handleSaveAd = async (formData: BannerAdFormData) => {
    const endpoint = editingAd ? `/api/ads/${editingAd.id}` : "/api/ads";
    const method = editingAd ? "PATCH" : "POST";
    const res = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ad) {
      if (editingAd) {
        setAds((prev) => prev.map((ad) => (ad.id === data.ad.id ? data.ad : ad)));
        showToast("success", "Ad updated successfully!");
      } else {
        setAds((prev) => [data.ad, ...prev]);
        showToast("success", "Ad created successfully!");
      }
      setShowEditModal(false);
      setEditingAd(null);
    } else {
      showToast("error", data?.error || "Failed to save ad");
    }
  };

  const handleSaveTopBanner = async (formData: TopBannerFormData) => {
    const endpoint = editingTopBanner ? `/api/top-banners/${editingTopBanner.id}` : "/api/top-banners";
    const method = editingTopBanner ? "PATCH" : "POST";
    const res = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.banner) {
      if (editingTopBanner) {
        setTopBanners((prev) => prev.map((b) => (b.id === data.banner.id ? data.banner : b)));
        showToast("success", "Top banner updated!");
      } else {
        setTopBanners((prev) => [data.banner, ...prev]);
        showToast("success", "Top banner created!");
      }
      setShowEditModal(false);
      setEditingTopBanner(null);
    } else {
      showToast("error", data?.error || "Failed to save top banner");
    }
  };

  const confirmDelete = async () => {
    if (!deletingAd) return;
    setDeleteLoading(true);
    try {
      const endpoint =
        deleteType === "banner_ad"
          ? `/api/ads/${deletingAd.id}`
          : `/api/top-banners/${deletingAd.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      if (res.ok) {
        if (deleteType === "banner_ad") {
          setAds((prev) => prev.filter((a) => a.id !== deletingAd.id));
        } else {
          setTopBanners((prev) => prev.filter((b) => b.id !== deletingAd.id));
        }
        showToast("success", "Deleted successfully!");
      } else {
        const data = await res.json().catch(() => ({}));
        showToast("error", data?.error || "Failed to delete");
      }
    } finally {
      setDeleteLoading(false);
      setShowDeleteModal(false);
      setDeletingAd(null);
    }
  };

  return {
    activeTab, setActiveTab,
    ads, adsLoading, adsPage, adsHasMore, adsSearchQuery,
    locationFilter, setLocationFilter, typeFilter, setTypeFilter,
    topBanners, topBannersLoading, topBannersSearchQuery,
    showEditModal, setShowEditModal,
    editingAd, setEditingAd, editingTopBanner, setEditingTopBanner,
    showDeleteModal, setShowDeleteModal,
    deletingAd, setDeletingAd, deleteType, setDeleteType, deleteLoading,
    loadAds, handleAdsSearch, handleTopBannersSearch,
    handleSaveAd, handleSaveTopBanner, confirmDelete,
  };
}
