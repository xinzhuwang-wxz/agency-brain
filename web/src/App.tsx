import { Route, Routes, Navigate } from "react-router-dom";
import { LandingPage } from "@/pages/LandingPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { CreatorDetailPage } from "@/pages/CreatorDetailPage";
import { BrandPage } from "@/pages/BrandPage";
import { ContractsPage } from "@/pages/ContractsPage";
import { ContractDetailPage } from "@/pages/ContractDetailPage";
import { LoginPage } from "@/pages/LoginPage";
import { SettlementsPage } from "@/pages/SettlementsPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { VerifyEmailPage } from "@/pages/VerifyEmailPage";

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/brand" element={<BrandPage />} />
      <Route path="/contracts" element={<ContractsPage />} />
      <Route path="/contracts/:id" element={<ContractDetailPage />} />
      <Route path="/settlements" element={<SettlementsPage />} />
      <Route path="/creators/:id" element={<CreatorDetailPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
