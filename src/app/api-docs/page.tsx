"use client";
import dynamic from "next/dynamic";
import "@swagger-api/apidom-ns-openapi-3-1";
import "swagger-ui-react/swagger-ui.css";

const SwaggerUI = dynamic(() => import("swagger-ui-react"), { ssr: false });

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
        <div className="mx-auto max-w-6xl">
          <h1 className="text-xl font-semibold text-slate-900">HelpDesk Pro API Documentation</h1>
          <p className="text-sm text-slate-600 mt-1">
            OpenAPI 3.1 reference for the HelpDesk Pro REST API. Use the <span className="font-medium">Authorize</span> button to set a Bearer token from <code className="bg-slate-100 px-1 rounded">POST /api/v1/auth/login</code>.
          </p>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-2 sm:px-4 py-4">
        <SwaggerUI url="/openapi.yaml" docExpansion="list" defaultModelsExpandDepth={1} persistAuthorization={true} />
      </div>
    </div>
  );
}
