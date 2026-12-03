import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { queryClient } from "@/lib/queryClient";
import { isSupabaseConfigured } from "@/lib/supabase";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ToastProvider } from "@/components/common/Toast";
import { router } from "./App";
import { SetupRequired } from "@/pages/public/SetupRequired";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isSupabaseConfigured ? (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    ) : (
      <SetupRequired />
    )}
  </StrictMode>,
);
