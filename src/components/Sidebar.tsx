import React, { useState } from "react";
import { 
  LayoutDashboard, 
  Send, 
  Users, 
  BarChart3, 
  Settings, 
  LogOut, 
  GraduationCap, 
  Menu, 
  X,
  PhoneCall,
  User
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  adminName: string;
  onLogout: () => void;
}

export default function Sidebar({ activeTab, setActiveTab, adminName, onLogout }: SidebarProps) {
  const [isOpen, setIsOpen] = useState(false);

  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "campaigns", label: "Campaigns", icon: Send },
    { id: "interested", label: "Interested Candidates", icon: Users },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <>
      {/* Mobile Top Header Banner */}
      <div id="mobile_header" className="lg:hidden flex items-center justify-between px-6 py-4 bg-slate-900 text-white border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white leading-tight font-display">Exposys</h1>
            <span className="text-[9px] text-slate-400 font-mono tracking-wider block uppercase leading-none">WhatsApp Outreach</span>
          </div>
        </div>
        <button 
          onClick={() => setIsOpen(!isOpen)} 
          className="p-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Slide-over Mobile Drawer / Desktop Sidebar */}
      <div id="sidebar_container" className={`
        fixed inset-y-0 left-0 z-45 w-64 bg-slate-900 border-r border-slate-800/60 text-white flex flex-col justify-between transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 h-screen
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        {/* Core Sidebar Header */}
        <div className="p-6 flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 text-emerald-400 rounded-xl border border-emerald-500/20 shadow-sm shadow-emerald-900/10">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-white leading-tight font-display">Exposys</h2>
              <span className="text-[10px] text-emerald-400/80 font-mono tracking-wider block uppercase font-medium">Outreach Hub</span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-slate-800/80 text-emerald-400 border border-slate-700/50 shadow-sm shadow-black/10 font-semibold"
                      : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-200 border border-transparent"
                  }`}
                >
                  <Icon className={`w-4 h-4 transition-colors ${isActive ? "text-emerald-400" : "text-slate-400"}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Admin User Card Info */}
        <div className="p-6 border-t border-slate-800/60 flex flex-col gap-4">
          <div className="flex items-center gap-3 bg-slate-800/20 p-3 rounded-xl border border-slate-800/50">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 text-emerald-400 rounded-lg flex items-center justify-center font-bold text-xs border border-emerald-500/10">
              {adminName ? adminName.substring(0, 2).toUpperCase() : "AD"}
            </div>
            <div className="overflow-hidden">
              <h4 className="text-xs font-semibold text-slate-200 truncate leading-tight font-sans">{adminName}</h4>
              <span className="text-[10px] text-slate-500 font-mono">Senior Admin</span>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-800/40 hover:bg-red-500/10 hover:text-red-400 text-slate-400 rounded-lg text-xs font-medium transition-all border border-transparent hover:border-red-500/10"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Backdrop for mobile drawer */}
      {isOpen && (
        <div 
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
        />
      )}
    </>
  );
}
