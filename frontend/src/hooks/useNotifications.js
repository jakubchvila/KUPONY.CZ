import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export function useNotifications(user) {
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    try {
      const { data } = await api.get("/me/notifications");
      setItems(data);
    } catch {
      setItems([]);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  return { items, reload: load };
}
