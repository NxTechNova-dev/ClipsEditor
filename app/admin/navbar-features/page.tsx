"use client";
import { useState, useEffect } from "react";
import { Settings, Eye, EyeOff, ChevronUp, ChevronDown, Save } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface NavbarFeature {
  key: string;
  title: string;
  isEnabled: boolean;
  isVisible: boolean;
  order: number;
}

export default function NavbarFeaturesManager() {
  const [features, setFeatures] = useState<NavbarFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchFeatures();
  }, []);

  const fetchFeatures = async () => {
    try {
      const res = await fetch("/api/admin/navbar-features");
      const data = await res.json();
      
      if (data.features && data.features.length > 0) {
        setFeatures(data.features);
      } else {
        await initializeDefaultFeatures();
      }
    } catch (error) {
      console.error("Error fetching features:", error);
      await initializeDefaultFeatures();
    } finally {
      setLoading(false);
    }
  };

  const initializeDefaultFeatures = async () => {
    const defaultFeatures = [
      { key: "home", title: "Home", isEnabled: true, isVisible: true, order: 0 },
      { key: "my-videos", title: "My Videos", isEnabled: true, isVisible: true, order: 1 },
      { key: "editor", title: "Editor", isEnabled: false, isVisible: true, order: 2 },
      { key: "api", title: "API", isEnabled: true, isVisible: true, order: 3 },
      { key: "publish-schedule", title: "Publish & Schedule", isEnabled: false, isVisible: true, order: 4 },
      { key: "social-accounts", title: "Social Accounts", isEnabled: true, isVisible: true, order: 5 },
      { key: "social-dashboard", title: "Social Dashboard", isEnabled: false, isVisible: true, order: 6 },
      { key: "analytics", title: "Analytics", isEnabled: false, isVisible: true, order: 7 },
      { key: "templates", title: "Templates", isEnabled: false, isVisible: true, order: 8 },
      { key: "account", title: "Account", isEnabled: true, isVisible: true, order: 9 },
      { key: "storage", title: "Storage", isEnabled: false, isVisible: true, order: 10 },
      { key: "help", title: "Help", isEnabled: true, isVisible: true, order: 11 },
      { key: "subscription", title: "Subscription", isEnabled: true, isVisible: true, order: 12 },
    ];
    setFeatures(defaultFeatures);
    
    // Save defaults to database
    try {
      await fetch("/api/admin/navbar-features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features: defaultFeatures }),
      });
    } catch (error) {
      console.error("Error saving default features:", error);
    }
  };

  const handleToggleEnabled = (key: string) => {
    setFeatures(features.map(f =>
      f.key === key ? { ...f, isEnabled: !f.isEnabled } : f
    ));
  };

  const handleToggleVisible = (key: string) => {
    setFeatures(features.map(f =>
      f.key === key ? { ...f, isVisible: !f.isVisible } : f
    ));
  };

  const moveUp = (index: number) => {
    if (index === 0) return;
    const newFeatures = [...features];
    [newFeatures[index - 1], newFeatures[index]] = [newFeatures[index], newFeatures[index - 1]];
    newFeatures.forEach((f, i) => f.order = i);
    setFeatures(newFeatures);
  };

  const moveDown = (index: number) => {
    if (index === features.length - 1) return;
    const newFeatures = [...features];
    [newFeatures[index], newFeatures[index + 1]] = [newFeatures[index + 1], newFeatures[index]];
    newFeatures.forEach((f, i) => f.order = i);
    setFeatures(newFeatures);
  };

  const enableAll = () => {
    setFeatures(features.map(f => ({ ...f, isEnabled: true, isVisible: true })));
  };

  const disableAll = () => {
    setFeatures(features.map(f => ({ ...f, isEnabled: false })));
  };

  const saveFeatures = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/navbar-features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features }),
      });

      if (res.ok) {
        toast({ title: "Navbar features updated successfully" });
      } else {
        throw new Error("Failed to save");
      }
    } catch (error) {
      toast({ title: "Failed to update navbar features", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center p-8"><div className="animate-spin h-8 w-8 border-4 border-purple-500 border-t-transparent rounded-full"></div></div>;
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Settings className="w-6 h-6 text-purple-600" />
          <h2 className="text-xl font-semibold">Navbar Feature Management</h2>
        </div>
        <div className="flex gap-2">
          <button onClick={enableAll} className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm">
            Enable All
          </button>
          <button onClick={disableAll} className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm">
            Disable All
          </button>
          <button onClick={saveFeatures} disabled={saving} className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2">
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {features.map((feature, index) => (
          <div key={feature.key} className="flex items-center gap-4 p-4 border rounded-lg hover:bg-gray-50 transition-colors">
            <div className="flex flex-col gap-1">
              <button onClick={() => moveUp(index)} disabled={index === 0} className="p-1 hover:bg-gray-200 rounded disabled:opacity-30">
                <ChevronUp className="w-4 h-4" />
              </button>
              <button onClick={() => moveDown(index)} disabled={index === features.length - 1} className="p-1 hover:bg-gray-200 rounded disabled:opacity-30">
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex-1">
              <h3 className="font-medium">{feature.title}</h3>
              <p className="text-sm text-gray-500">{feature.key}</p>
            </div>

            <div className="flex items-center gap-4">
              <button onClick={() => handleToggleVisible(feature.key)} className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                feature.isVisible ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"
              }`}>
                {feature.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                {feature.isVisible ? "Visible" : "Hidden"}
              </button>

              <button onClick={() => handleToggleEnabled(feature.key)} className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                feature.isEnabled ? "bg-green-600 text-white" : "bg-gray-300 text-gray-600"
              }`}>
                {feature.isEnabled ? "Enabled" : "Disabled"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <h3 className="font-medium text-blue-900 mb-2">Feature States:</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li><strong>Enabled:</strong> Feature is fully functional and accessible</li>
          <li><strong>Disabled:</strong> Feature shows with "upcoming" badge and lighter styling</li>
          <li><strong>Visible:</strong> Feature appears in the navbar</li>
          <li><strong>Hidden:</strong> Feature is completely hidden from navbar</li>
        </ul>
      </div>
    </div>
  );
}
