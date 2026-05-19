import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect } from "vitest";
import ReportTable from "@/components/reports/ReportTable";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const mockReports = [
  {
    id: "r1",
    title: "London Relocation",
    status: "DRAFT",
    reportType: "RELOCATION",
    locationName: "London, UK",
    locationLat: 51.5,
    locationLng: -0.1,
    shareToken: null,
    sharePasswordHash: null,
    personId: "p1",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
  },
];

describe("ReportTable", () => {
  it("renders a publish button for each report", () => {
    render(
      <ReportTable reports={mockReports} personId="p1" />
    );

    expect(screen.getByTestId("publish-button")).toBeInTheDocument();
  });

  it("renders report title", () => {
    render(
      <ReportTable reports={mockReports} personId="p1" />
    );

    expect(screen.getByText("London Relocation")).toBeInTheDocument();
  });

  it("renders DRAFT status badge", () => {
    render(
      <ReportTable reports={mockReports} personId="p1" />
    );

    expect(screen.getByText("DRAFT")).toBeInTheDocument();
  });

  it("renders unpublish button for published reports", () => {
    const publishedReports = [
      {
        ...mockReports[0],
        status: "PUBLISHED",
        shareToken: "abc123",
      },
    ];

    render(
      <ReportTable reports={publishedReports} personId="p1" />
    );

    expect(screen.getByText("Unpublish")).toBeInTheDocument();
  });
});
