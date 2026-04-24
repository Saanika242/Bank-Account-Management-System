import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomersPanel } from "@/components/admin/CustomersPanel";
import { AccountsApprovalPanel } from "@/components/admin/AccountsApprovalPanel";
import { AdminRequestsQueue } from "@/components/admin/AdminRequestsQueue";
import { ReportsPanel } from "@/components/admin/ReportsPanel";
import { SettingsPanel } from "@/components/admin/SettingsPanel";
import { AuditLogPanel } from "@/components/admin/AuditLogPanel";

export default function AdminDashboard() {
  return (
    <main className="container py-8 lg:py-12 space-y-6">
      <header>
        <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Admin panel</p>
        <h1 className="font-display text-4xl mt-1">Run the bank</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Approve accounts, decide requests, manage customers and tune system settings.
        </p>
      </header>

      <Tabs defaultValue="reports">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="approvals">Account approvals</TabsTrigger>
          <TabsTrigger value="requests">Request queue</TabsTrigger>
          <TabsTrigger value="customers">Customers</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="audit">Audit log</TabsTrigger>
        </TabsList>
        <TabsContent value="reports" className="mt-6"><ReportsPanel /></TabsContent>
        <TabsContent value="approvals" className="mt-6"><AccountsApprovalPanel /></TabsContent>
        <TabsContent value="requests" className="mt-6"><AdminRequestsQueue /></TabsContent>
        <TabsContent value="customers" className="mt-6"><CustomersPanel /></TabsContent>
        <TabsContent value="settings" className="mt-6"><SettingsPanel /></TabsContent>
        <TabsContent value="audit" className="mt-6"><AuditLogPanel /></TabsContent>
      </Tabs>
    </main>
  );
}
