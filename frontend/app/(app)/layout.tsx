import { AuthGuard } from "@/components/auth/AuthGuard";
import { DataProvider } from "@/components/data/DataProvider";
import { Sidebar } from "@/components/layout/Sidebar";
import { LocalDataNotice } from "@/components/data/LocalDataNotice";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <DataProvider>
        <div className="app-backdrop min-h-screen">
          <Sidebar />
          <main className="min-h-screen px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 sm:px-7 lg:ml-[260px] lg:px-9 lg:pb-12 lg:pt-5 xl:px-10">
            <div className="mx-auto max-w-[1280px]"><LocalDataNotice />{children}</div>
          </main>
        </div>
      </DataProvider>
    </AuthGuard>
  );
}
