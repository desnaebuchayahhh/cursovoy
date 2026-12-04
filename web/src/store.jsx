import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, getToken, setToken } from "./api";

const Ctx = createContext(null);
const CART_KEY = "myaso-cart";
const EMPTY_CATALOG = { categories: [], dishes: [], tables: [], settings: {} };

function readCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }) {
  const [me, setMe] = useState(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState(null);
  const [catalog, setCatalog] = useState(EMPTY_CATALOG);
  const [cart, setCart] = useState(readCart);
  const [toast, setToast] = useState(null);
  const [online, setOnline] = useState(true);
  const [hallFocus, setHallFocus] = useState(null);
  const timer = useRef(0);

  const flash = useCallback((text, kind = "ok") => {
    setToast({ text, kind });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const loadCatalog = useCallback(async () => {
    try {
      setCatalog(await api("/api/catalog"));
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);

  const forget = useCallback(() => {
    setToken("");
    setMe(null);
    setData(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) return;
    try {
      const state = await api("/api/state");
      setData(state);
      setMe(state.me);
      setOnline(true);
    } catch (err) {
      if (err.status === 401) forget();
      else if (err.status === 0) setOnline(false);
    }
  }, [forget]);

  useEffect(() => {
    loadCatalog();
    refresh().finally(() => setReady(true));
  }, [loadCatalog, refresh]);

  useEffect(() => {
    if (!me) return undefined;
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [me, refresh]);

  const saveCart = useCallback((next) => {
    setCart(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  }, []);

  const run = useCallback(
    async (path, body, okText) => {
      try {
        const res = await api(path, { method: "POST", body: body || {} });
        const state = res.state || (res.orders ? res : null);
        if (state) setData(state);
        else if (getToken()) {
          try {
            const fresh = await api("/api/state");
            setData(fresh);
            setMe(fresh.me);
          } catch {
            /* ignore */
          }
        }
        if (okText) flash(typeof okText === "function" ? okText(res) : okText);
        return res;
      } catch (err) {
        flash(err.message, "bad");
        if (err.status === 401) forget();
        return null;
      }
    },
    [flash, forget]
  );

  const value = useMemo(() => {
    const dishById = (id) => catalog.dishes.find((d) => d.id === id);
    const can = (perm) => Boolean(me?.perms?.includes(perm));
    return {
      me,
      ready,
      online,
      toast,
      catalog,
      data,
      cart,
      can,
      flash,
      hallFocus,
      setHallFocus,
      run,
      refresh,
      loadCatalog,
      dishById,
      cartCount: cart.reduce((s, x) => s + x.qty, 0),
      cartSum: cart.reduce((s, x) => s + (dishById(x.id)?.price || 0) * x.qty, 0),
      addToCart(id) {
        const dish = dishById(id);
        if (!dish?.available) return;
        const found = cart.find((x) => x.id === id);
        saveCart(found ? cart.map((x) => (x.id === id ? { ...x, qty: x.qty + 1 } : x)) : [...cart, { id, qty: 1 }]);
        flash(`${dish.name} — в корзине`);
      },
      setCartQty(id, n) {
        saveCart(n > 0 ? cart.map((x) => (x.id === id ? { ...x, qty: n } : x)) : cart.filter((x) => x.id !== id));
      },
      clearCart() {
        saveCart([]);
      },
      async login(login, password) {
        try {
          const res = await api("/api/login", { method: "POST", body: { login, password } });
          setToken(res.token);
          setMe(res.user);
          await refresh();
          return res.user;
        } catch (err) {
          flash(err.message, "bad");
          return null;
        }
      },
      async register(form) {
        try {
          const res = await api("/api/register", { method: "POST", body: form });
          setToken(res.token);
          setMe(res.user);
          await refresh();
          flash("Учётная запись создана");
          return res.user;
        } catch (err) {
          flash(err.message, "bad");
          return null;
        }
      },
      async logout() {
        await api("/api/logout", { method: "POST" }).catch(() => {});
        forget();
      },
    };
  }, [me, ready, online, toast, catalog, data, cart, flash, hallFocus, run, refresh, loadCatalog, saveCart, forget]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("StoreProvider missing");
  return ctx;
}
