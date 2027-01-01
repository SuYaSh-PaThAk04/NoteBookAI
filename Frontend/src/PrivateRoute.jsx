import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { checkAuth } from "./api/api";

const PrivateRoute = ({ children }) => {
  const token = localStorage.getItem("accessToken");
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    const verify = async () => {
      if (!token || token === "undefined" || token === "null") {
        setStatus("guest");
        return;
      }

      try {
        await checkAuth();
        setStatus("authed");
      } catch {
        localStorage.removeItem("accessToken");
        setStatus("guest");
      }
    };

    verify();
  }, [token]);

  if (status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-200">
        Checking your session...
      </div>
    );
  }

  if (status === "guest") {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default PrivateRoute;
