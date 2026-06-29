import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export function useMarketplaceFilters() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("Vše");
  const [search, setSearch] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (category && category !== "Vše") params.category = category;
      if (searchTerm.trim()) params.search = searchTerm.trim();
      const { data } = await api.get("/coupons", { params });
      setCoupons(data);
    } catch {
      setCoupons([]);
    } finally {
      setLoading(false);
    }
  }, [category, searchTerm]);

  useEffect(() => { fetchCoupons(); }, [fetchCoupons]);

  return {
    coupons, loading,
    category, setCategory,
    search, setSearch,
    searchTerm, setSearchTerm,
    refetch: fetchCoupons,
  };
}
