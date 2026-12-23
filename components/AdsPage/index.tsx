"use client";

import React, { useState } from "react";
import { LayoutGrid, Layers } from "lucide-react";
import { AuthResult } from "@/lib/auth";
import TopNavbar from "@/components/TopNavbar";
import QuickActionsBar from "@/components/QuickActionsBar";
import BannerAdsTab from "./BannerAdsTab";
import TopBannersTab from "./TopBannersTab";
import DeleteConfirmModal from "./DeleteConfirmModal";
import AssetSelectModal from "./AssetSelectModal";
import CompanySelectModal from "./CompanySelectModal";
import { useAdsPage } from "./useAdsPage";

interface AdsPageProps {
  user?: AuthResult;
}

export default function AdsPage({ user }: AdsPageProps) {
  const state = useAdsPage();
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [assetSelectCallback, setAssetSelectCallback] = useState<((id: string, url: string) => void) | null>(null);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [companySelectCallback, setCompanySelectCallback] = useState<((id: string, name: string) => void) | null>(null);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      <TopNavbar title="Ads & Banners" user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <QuickActionsBar
          user={user}
          primaryAction={{
            label: state.activeTab === "banner_ads" ? "Create New Ad" : "Create Top Banner",
            onClick: () => {
              state.setEditingAd(null);
              state.setEditingTopBanner(null);
              state.setShowEditModal(true);
            },
          }}
        />

        <div className="flex items-center gap-3 mb-6">
          <button
            type="button"
            onClick={() => state.setActiveTab("banner_ads")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-sm font-medium ${
              state.activeTab === "banner_ads"
                ? "bg-[#3182ce] text-white"
                : "bg-white text-gray-700 border border-slate-200 hover:bg-gray-50"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Banner Ads
          </button>
          <button
            type="button"
            onClick={() => state.setActiveTab("top_banners")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors text-sm font-medium ${
              state.activeTab === "top_banners"
                ? "bg-[#3182ce] text-white"
                : "bg-white text-gray-700 border border-slate-200 hover:bg-gray-50"
            }`}
          >
            <Layers className="w-4 h-4" />
            Top Banners
          </button>
        </div>

        {state.activeTab === "banner_ads" && (
          <BannerAdsTab
            ads={state.ads}
            adsLoading={state.adsLoading}
            adsHasMore={state.adsHasMore}
            adsSearchQuery={state.adsSearchQuery}
            locationFilter={state.locationFilter}
            typeFilter={state.typeFilter}
            showEditModal={state.showEditModal}
            editingAd={state.editingAd}
            onLocationFilter={state.setLocationFilter}
            onTypeFilter={state.setTypeFilter}
            onSearch={state.handleAdsSearch}
            onEditAd={(ad) => { state.setEditingAd(ad); state.setEditingTopBanner(null); state.setShowEditModal(true); }}
            onDeleteClick={(item, type) => { state.setDeletingAd(item); state.setDeleteType(type); state.setShowDeleteModal(true); }}
            onSaveAd={state.handleSaveAd}
            onCloseModal={() => { state.setShowEditModal(false); state.setEditingAd(null); }}
            onLoadMore={() => {
              if (!state.adsLoading && state.adsHasMore) {
                void state.loadAds(state.adsPage + 1, false, {
                  location: state.locationFilter || undefined,
                  banner_type: state.typeFilter || undefined,
                });
              }
            }}
            onSelectAsset={(cb) => { setAssetSelectCallback(() => cb); setShowAssetModal(true); }}
            onSelectCompany={(cb) => { setCompanySelectCallback(() => cb); setShowCompanyModal(true); }}
          />
        )}

        {state.activeTab === "top_banners" && (
          <TopBannersTab
            topBanners={state.topBanners}
            topBannersLoading={state.topBannersLoading}
            topBannersSearchQuery={state.topBannersSearchQuery}
            showEditModal={state.showEditModal}
            editingTopBanner={state.editingTopBanner}
            onSearch={state.handleTopBannersSearch}
            onEditBanner={(b) => { state.setEditingTopBanner(b); state.setEditingAd(null); state.setShowEditModal(true); }}
            onDeleteClick={(item, type) => { state.setDeletingAd(item); state.setDeleteType(type); state.setShowDeleteModal(true); }}
            onSaveBanner={state.handleSaveTopBanner}
            onCloseModal={() => { state.setShowEditModal(false); state.setEditingTopBanner(null); }}
          />
        )}
      </main>

      <DeleteConfirmModal
        isOpen={state.showDeleteModal}
        onClose={() => state.setShowDeleteModal(false)}
        onConfirm={state.confirmDelete}
        deleteLoading={state.deleteLoading}
        item={state.deletingAd}
        deleteType={state.deleteType}
      />
      <AssetSelectModal
        isOpen={showAssetModal}
        onClose={() => setShowAssetModal(false)}
        onSelect={(id, url) => {
          assetSelectCallback?.(id, url);
          setShowAssetModal(false);
          setAssetSelectCallback(null);
        }}
      />
      <CompanySelectModal
        isOpen={showCompanyModal}
        onClose={() => setShowCompanyModal(false)}
        onSelect={(id, name) => {
          companySelectCallback?.(id, name);
          setShowCompanyModal(false);
          setCompanySelectCallback(null);
        }}
      />
    </div>
  );
}
