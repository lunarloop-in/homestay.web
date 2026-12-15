import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatDateTimeIST } from "@/lib/utils";

export interface PoliceRegisterRow {
  bookingCode: string;
  source: string;
  status: string;
  rooms: string;
  guestName: string;
  guestType: string;
  age: number | null;
  gender: string | null;
  phone: string | null;
  address: string | null;
  nationality: string | null;
  idType: string | null;
  idNumber: string | null;
  checkinDatetime: string;
  checkoutDatetime: string;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadPoliceRegisterCsv(
  propertyName: string,
  rows: PoliceRegisterRow[]
) {
  const headers = [
    "Booking Code",
    "Source",
    "Status",
    "Room(s)",
    "Guest Name",
    "Type",
    "Age",
    "Gender",
    "Phone",
    "Address",
    "Nationality",
    "ID Type",
    "ID Number",
    "Check-in",
    "Check-out",
  ];

  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) =>
      [
        row.bookingCode,
        row.source,
        row.status,
        row.rooms,
        row.guestName,
        row.guestType,
        row.age ?? "",
        row.gender ?? "",
        row.phone ?? "",
        row.address ?? "",
        row.nationality ?? "",
        row.idType ?? "",
        row.idNumber ?? "",
        formatDateTimeIST(row.checkinDatetime),
        formatDateTimeIST(row.checkoutDatetime),
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  const blob = new Blob([csvLines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${propertyName.toLowerCase().replace(/\s+/g, "-")}-guest-register.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadPoliceRegisterPdf(
  propertyName: string,
  propertyAddress: string | null,
  rows: PoliceRegisterRow[]
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.setFontSize(15);
  doc.text(`${propertyName} — Guest Verification Register`, 40, 40);
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(
    `${propertyAddress || "India"} | Generated: ${formatDateTimeIST(new Date())}`,
    40,
    56
  );

  autoTable(doc, {
    startY: 70,
    styles: { fontSize: 7.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 58, 47] },
    head: [
      [
        "Code",
        "Src",
        "Room(s)",
        "Guest Name",
        "Phone",
        "Address",
        "ID Type",
        "ID Number",
        "Check-in",
        "Check-out",
      ],
    ],
    body: rows.map((row) => [
      row.bookingCode,
      row.source,
      row.rooms,
      `${row.guestName}${row.age ? ` (${row.age})` : ""}`,
      row.phone || "-",
      row.address || "-",
      row.idType || "-",
      row.idNumber || "-",
      formatDateTimeIST(row.checkinDatetime),
      formatDateTimeIST(row.checkoutDatetime),
    ]),
  });

  doc.save(
    `${propertyName.toLowerCase().replace(/\s+/g, "-")}-police-register.pdf`
  );
}
