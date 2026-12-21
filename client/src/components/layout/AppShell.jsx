import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Cpu,
  Database,
  GitMerge,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  User,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { dropdownVariants } from "../../animations/variants";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { api } from "../../services/api";
import AdminElevateModal from "../common/AdminElevateModal";
import StatusBadge from "../common/StatusBadge";

const NAV_ITEMS = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { path: "/my-tickets", label: "My Tickets", icon: ClipboardList, adminOnly: false, needsSpace: true },
  { path: "/space/vmdr", label: "VMDR Space", icon: Cpu, adminOnly: false, space: "vmdr" },
  { path: "/space/native", label: "Native Space", icon: Layers, adminOnly: false, space: "native" },
  { path: "/history", label: "Association History", icon: History, adminOnly: false },
  { path: "/data-management", label: "Data Management", icon: Database, adminOnly: false },
  { path: "/analytics", label: "Analytics", icon: BarChart3, adminOnly: false },
  { path: "/admin", label: "Admin Panel", icon: ShieldCheck, adminOnly: true },
  { path: "/settings", label: "Settings", icon: Settings, adminOnly: false },
  { path: "/profile", label: "User Profile", icon: User, adminOnly: false },
];

const ROUTE_TITLES = {
  "/": { title: "Executive Dashboard", crumb: "Overview" },
  "/my-tickets": { title: "My Tickets", crumb: "Personal Dashboard" },
  "/space/vmdr": { title: "VMDR Space", crumb: "Ticket Association" },
  "/space/native": { title: "Native Space", crumb: "Ticket Association" },
  "/history": { title: "Association History", crumb: "Execution Logs" },
  "/data-management": { title: "Data Management", crumb: "CSV Datasets" },
  "/analytics": { title: "Analytics & Reporting", crumb: "Deep Insights" },
  "/admin": { title: "Admin Panel", crumb: "Administration" },
  "/settings": { title: "Settings", crumb: "Preferences" },
  "/profile": { title: "User Profile", crumb: "Account & Security" },
};

export default function AppShell({ children }) {
  const { user, isAdmin, spaces, logout, revokeAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  const [profileOpen, setProfileOpen] = useState(false);
  const [elevateModalOpen, setElevateModalOpen] = useState(false);
  const [systemHealthy, setSystemHealthy] = useState(true);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => (!item.adminOnly || isAdmin) && (!item.space || spaces.includes(item.space)) &&
          (!item.needsSpace || spaces.length > 0)
      ),
    [isAdmin, spaces]
  );

  const routeInfo = ROUTE_TITLES[location.pathname] || {
    title: "Association Workbench",
    crumb: "Workspace",
  };

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    const checkHealth = async () => {
      try {
        const res = await fetch("/api/health");
        if (mounted) setSystemHealthy(res.ok);
      } catch {
        if (mounted) setSystemHealthy(false);
      }
    };
    checkHealth();
    const id = setInterval(checkHealth, 30000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
    };
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await api.searchTickets(q);
        setSearchResults(data.results || []);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 240);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      try {
        const data = await api.getNotifications();
        setNotifications(data.notifications || []);
      } catch {
        setNotifications([]);
      }
    }
  };

  const displayName = user?.name || "Zoho One User";
  const displayEmail = user?.email || "authenticated@zohocorp.com";

  const renderSidebarBody = (isMobile = false) => {
    const isSlim = collapsed && !isMobile;
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: isSlim ? "16px 10px" : "18px 14px" }}>
        {/* Brand Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: isSlim ? "center" : "space-between",
            gap: 10,
            paddingBottom: 18,
            borderBottom: "1px solid var(--border-subtle)",
            marginBottom: 14,
          }}
        >
          <Link
            to="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              textDecoration: "none",
              color: "var(--text-primary)",
              overflow: "hidden",
            }}
          >
            <motion.div
              whileHover={{ rotate: 12, scale: 1.06 }}
              transition={{ type: "spring", stiffness: 360, damping: 20 }}
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "linear-gradient(135deg, #0ea5e9, #6366f1)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
                boxShadow: "0 6px 18px -4px rgba(14, 165, 233, 0.55)",
              }}
            >
              <GitMerge size={18} color="#fff" />
            </motion.div>
            {!isSlim && (
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: "0.92rem", letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>
                  Association
                </div>
                <div style={{ fontSize: "0.7rem", color: "var(--accent-cyan)", fontWeight: 600, letterSpacing: "0.06em" }}>
                  WORKBENCH 2.0
                </div>
              </div>
            )}
          </Link>

          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="aw-btn aw-btn-ghost"
              title={isSlim ? "Expand sidebar" : "Collapse sidebar"}
              style={{ padding: 6 }}
            >
              {isSlim ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <motion.div
                key={item.path}
                style={{ position: "relative" }}
                whileHover={{ x: isSlim ? 0 : 3 }}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                onMouseEnter={() => isSlim && setHoveredNav(item.path)}
                onMouseLeave={() => setHoveredNav(null)}
              >
                <NavLink
                  to={item.path}
                  style={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: isSlim ? "center" : "flex-start",
                    gap: 11,
                    padding: isSlim ? "10px" : "10px 12px",
                    borderRadius: 10,
                    textDecoration: "none",
                    fontSize: "0.86rem",
                    fontWeight: active ? 600 : 500,
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                    transition: "color 0.15s ease",
                    zIndex: 1,
                  }}
                >
                  {active && (
                    <motion.div
                      layoutId={isMobile ? "mobileSidebarPill" : "sidebarActivePill"}
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: 10,
                        background: "linear-gradient(135deg, rgba(14, 165, 233, 0.16), rgba(99, 102, 241, 0.16))",
                        border: "1px solid var(--border-glow)",
                        zIndex: -1,
                      }}
                    />
                  )}
                  <Icon size={18} style={{ color: active ? "var(--accent-cyan)" : "currentColor", flexShrink: 0 }} />
                  {!isSlim && <span style={{ whiteSpace: "nowrap" }}>{item.label}</span>}
                </NavLink>

                {/* Tooltip when sidebar collapsed */}
                <AnimatePresence>
                  {isSlim && hoveredNav === item.path && (
                    <motion.div
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -6 }}
                      transition={{ duration: 0.14 }}
                      style={{
                        position: "absolute",
                        left: "calc(100% + 12px)",
                        top: "50%",
                        transform: "translateY(-50%)",
                        padding: "6px 11px",
                        borderRadius: 8,
                        background: "var(--bg-glass-strong)",
                        border: "1px solid var(--border-glow)",
                        color: "var(--text-primary)",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        zIndex: 100,
                        boxShadow: "var(--shadow-card)",
                        pointerEvents: "none",
                      }}
                    >
                      {item.label}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </nav>

        {/* User Footer Card */}
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          <motion.div
            whileHover={{ y: -2 }}
            onClick={() => navigate("/profile")}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: isSlim ? "center" : "flex-start",
              gap: 10,
              padding: isSlim ? 6 : "9px 10px",
              borderRadius: 12,
              background: "var(--bg-surface-soft)",
              border: "1px solid var(--border-subtle)",
              cursor: "pointer",
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: isAdmin
                  ? "linear-gradient(135deg, #f43f5e, #6366f1)"
                  : "linear-gradient(135deg, #0ea5e9, #10b981)",
                display: "grid",
                placeItems: "center",
                fontWeight: 700,
                fontSize: "0.85rem",
                color: "#fff",
                flexShrink: 0,
              }}
            >
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            {!isSlim && (
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: "0.82rem", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {displayName}
                </div>
                <div style={{ fontSize: "0.71rem", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {displayEmail}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ position: "relative", zIndex: 1, display: "flex", minHeight: "100vh" }}>
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 264 }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="aw-desktop-sidebar"
        style={{
          position: "sticky",
          top: 0,
          height: "100vh",
          flexShrink: 0,
          background: "var(--bg-sidebar)",
          backdropFilter: "blur(22px)",
          borderRight: "1px solid var(--border-subtle)",
          zIndex: 40,
        }}
      >
        {renderSidebarBody(false)}
      </motion.aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(2, 6, 23, 0.65)",
                zIndex: 80,
              }}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 340, damping: 32 }}
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                bottom: 0,
                width: 264,
                background: "var(--bg-elevated)",
                borderRight: "1px solid var(--border-subtle)",
                zIndex: 90,
              }}
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {/* Top Bar */}
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "12px 24px",
            background: "var(--bg-topbar)",
            backdropFilter: "blur(18px)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          {/* Left: Mobile toggle + Title & Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <button
              type="button"
              className="aw-btn aw-btn-ghost aw-mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              style={{ padding: 7 }}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.74rem", color: "var(--text-muted)" }}>
                <span>Workbench</span>
                <ChevronRight size={12} />
                <span style={{ color: "var(--accent-cyan)" }}>{routeInfo.crumb}</span>
              </div>
              <h1 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {routeInfo.title}
              </h1>
            </div>
          </div>

          {/* Center: Global Ticket Search */}
          <div style={{ position: "relative", flex: "0 1 360px", minWidth: 150 }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: 12,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
                pointerEvents: "none",
              }}
            />
            <input
              ref={searchRef}
              className="aw-input"
              style={{ paddingLeft: 35, paddingRight: searchQuery ? 30 : 54, fontSize: "0.82rem" }}
              placeholder="Search ticket ID, developer, module..."
              value={searchQuery}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchResults([]);
                  setSearchOpen(false);
                }}
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  padding: 2,
                }}
              >
                <X size={14} />
              </button>
            ) : (
              <span
                className="aw-mono"
                style={{
                  position: "absolute",
                  right: 9,
                  top: "50%",
                  transform: "translateY(-50%)",
                  fontSize: "0.68rem",
                  padding: "2px 6px",
                  borderRadius: 5,
                  background: "rgba(148, 163, 184, 0.16)",
                  color: "var(--text-muted)",
                  pointerEvents: "none",
                }}
              >
                Ctrl+K
              </span>
            )}

            <AnimatePresence>
              {searchOpen && (searchResults.length > 0 || searching) && (
                <motion.div
                  variants={dropdownVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="glass-panel"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 8px)",
                    left: 0,
                    right: 0,
                    maxHeight: 360,
                    overflowY: "auto",
                    padding: 8,
                    zIndex: 90,
                  }}
                >
                  {searching ? (
                    <div style={{ padding: 14, fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                      Searching tickets...
                    </div>
                  ) : (
                    searchResults.map((hit) => (
                      <button
                        key={`${hit.team}-${hit.ticket_id}`}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/space/${hit.team}?ticket=${encodeURIComponent(hit.ticket_id)}`);
                        }}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "9px 10px",
                          borderRadius: 8,
                          background: "transparent",
                          border: "none",
                          color: "var(--text-primary)",
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span className="aw-mono" style={{ fontWeight: 600, color: "var(--accent-cyan)", fontSize: "0.82rem" }}>
                              #{hit.ticket_id}
                            </span>
                            <span className="aw-badge aw-badge-slate">{hit.team.toUpperCase()}</span>
                          </div>
                          <div
                            style={{
                              fontSize: "0.77rem",
                              color: "var(--text-secondary)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              marginTop: 2,
                            }}
                          >
                            {hit.ticket_subject}
                          </div>
                        </div>
                        <StatusBadge status={hit.isPending ? "pending" : "associated"} label={hit.isPending ? "Pending" : "Associated"} />
                      </button>
                    ))
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right: Status, Theme Switcher, Notifications, Profile Dropdown */}
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div
              className="aw-status-pill"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "6px 11px",
                borderRadius: 999,
                background: "var(--bg-surface-soft)",
                border: "1px solid var(--border-subtle)",
                fontSize: "0.75rem",
                color: systemHealthy ? "var(--accent-emerald)" : "var(--accent-rose)",
              }}
            >
              <motion.span
                animate={{ scale: [1, 1.35, 1], opacity: [1, 0.55, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  background: systemHealthy ? "var(--accent-emerald)" : "var(--accent-rose)",
                }}
              />
              <Activity size={13} />
              <span>{systemHealthy ? "System Online" : "API Offline"}</span>
            </div>

            {/* Light / Dark Theme Toggle */}
            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={toggleTheme}
              className="aw-btn aw-btn-secondary"
              style={{ padding: 8 }}
              title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
              aria-label="Toggle theme"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDark ? "sun" : "moon"}
                  initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 45, opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.16 }}
                  style={{ display: "grid", placeItems: "center" }}
                >
                  {isDark ? <Sun size={16} color="#fbbf24" /> : <Moon size={16} color="#4f46e5" />}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            {/* Notifications */}
            <div ref={notifRef} style={{ position: "relative" }}>
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={toggleNotifications}
                className="aw-btn aw-btn-secondary"
                style={{ padding: 8 }}
                aria-label="Notifications"
              >
                <Bell size={16} />
              </motion.button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    variants={dropdownVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="glass-panel"
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "calc(100% + 10px)",
                      width: "min(340px, 90vw)",
                      maxHeight: 380,
                      overflowY: "auto",
                      padding: 12,
                      zIndex: 90,
                    }}
                  >
                    <div style={{ fontSize: "0.82rem", fontWeight: 700, padding: "4px 6px 10px", borderBottom: "1px solid var(--border-subtle)" }}>
                      Recent Activity
                    </div>
                    {notifications.length === 0 ? (
                      <div style={{ padding: 18, textAlign: "center", fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        No recent events recorded yet.
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            style={{
                              padding: "8px 10px",
                              borderRadius: 8,
                              background: "var(--bg-surface-soft)",
                              border: "1px solid var(--border-subtle)",
                              fontSize: "0.77rem",
                            }}
                          >
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                              <span style={{ fontWeight: 600 }}>{n.action}</span>
                              <StatusBadge status={n.status} />
                            </div>
                            <div style={{ color: "var(--text-muted)", marginTop: 3 }}>
                              {n.actor} • {new Date(n.timestamp).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile Dropdown (Sign-out button removed as requested) */}
            <div ref={profileRef} style={{ position: "relative" }}>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="aw-btn aw-btn-secondary"
                style={{ padding: "6px 10px", gap: 8 }}
              >
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 7,
                    background: isAdmin
                      ? "linear-gradient(135deg, #f43f5e, #6366f1)"
                      : "linear-gradient(135deg, #0ea5e9, #10b981)",
                    display: "grid",
                    placeItems: "center",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    color: "#fff",
                  }}
                >
                  {displayName.slice(0, 1).toUpperCase()}
                </div>
                <span style={{ fontSize: "0.8rem", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {displayName}
                </span>
                <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />
              </motion.button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    variants={dropdownVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="glass-panel"
                    style={{
                      position: "absolute",
                      right: 0,
                      top: "calc(100% + 10px)",
                      width: 250,
                      padding: 10,
                      zIndex: 90,
                    }}
                  >
                    <div style={{ padding: "6px 8px 10px", borderBottom: "1px solid var(--border-subtle)" }}>
                      <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>{displayName}</div>
                      <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", wordBreak: "break-all" }}>
                        {displayEmail}
                      </div>
                      <div style={{ marginTop: 6 }}>
                        <StatusBadge status={isAdmin ? "admin" : "user"} label={isAdmin ? "Admin Role" : "Standard Role"} />
                      </div>
                    </div>

                    <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
                      <button
                        type="button"
                        className="aw-btn aw-btn-ghost"
                        style={{ justifyContent: "flex-start" }}
                        onClick={() => navigate("/profile")}
                      >
                        <User size={15} />
                        Profile & Session
                      </button>

                      {!isAdmin ? (
                        <button
                          type="button"
                          className="aw-btn aw-btn-ghost"
                          style={{ justifyContent: "flex-start", color: "var(--accent-cyan)" }}
                          onClick={() => {
                            setProfileOpen(false);
                            setElevateModalOpen(true);
                          }}
                        >
                          <Shield size={15} />
                          Unlock Admin Role
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="aw-btn aw-btn-ghost"
                          style={{ justifyContent: "flex-start" }}
                          onClick={async () => {
                            await revokeAdmin();
                            setProfileOpen(false);
                            pushToast({ type: "info", title: "Role Updated", message: "Returned to standard user role." });
                          }}
                        >
                          <Shield size={15} />
                          Step Down Admin
                        </button>
                      )}

                      <button
                        type="button"
                        className="aw-btn aw-btn-ghost"
                        style={{ justifyContent: "flex-start", color: "var(--accent-rose)" }}
                        onClick={logout}
                      >
                        <LogOut size={15} />
                        Sign Out (Zoho SSO)
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main View Area */}
        <main style={{ flex: 1, padding: "22px 24px 36px", maxWidth: 1600, width: "100%", margin: "0 auto" }}>
          {children}
        </main>
      </div>

      <AdminElevateModal open={elevateModalOpen} onClose={() => setElevateModalOpen(false)} />

      <style>{`
        .aw-mobile-menu-btn { display: none; }
        @media (max-width: 960px) {
          .aw-desktop-sidebar { display: none !important; }
          .aw-mobile-menu-btn { display: inline-flex; }
          .aw-status-pill { display: none !important; }
        }
      `}</style>
    </div>
  );
}
