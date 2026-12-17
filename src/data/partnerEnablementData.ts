/** Sample learning and content records shown to partners until a learning system is connected. */
export interface Course {
  id: string;
  name: string;
  format: "Video" | "Course" | "Document";
  minutes: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  /** 0–100 */
  progress: number;
}
export interface Certification {
  id: string;
  name: string;
  courseId: string;
  /** ISO dates; empty while the course is still in progress / when the certificate never expires. */
  issuedOn: string;
  validUntil: string;
}
export interface ContentAsset {
  id: string;
  title: string;
  category: "Datasheets" | "Sales Enablement" | "Technical Documentation";
  fileType: string;
  sizeKb: number;
  updatedOn: string;
  owner: string;
  restricted?: boolean;
}

export const courses: Course[] = [
  { id: "c-hardware", name: "Hardware document", format: "Document", minutes: 45, level: "Beginner", progress: 100 },
  { id: "c-product101", name: "Ithina Product 101", format: "Course", minutes: 60, level: "Beginner", progress: 100 },
  { id: "c-ithina-doc", name: "Ithina Document", format: "Document", minutes: 30, level: "Beginner", progress: 100 },
  { id: "c-sales", name: "Sales Enablement", format: "Video", minutes: 60, level: "Intermediate", progress: 47 },
  { id: "c-tech", name: "Technical Overview", format: "Course", minutes: 90, level: "Advanced", progress: 20 },
];

export const certifications: Certification[] = [
  { id: "cert-doc", name: "Certificate Ithina Document", courseId: "c-ithina-doc", issuedOn: "2026-11-17", validUntil: "" },
  { id: "cert-impl", name: "Implementation Certified", courseId: "c-tech", issuedOn: "", validUntil: "" },
  { id: "cert-sales", name: "Sales Certified", courseId: "c-product101", issuedOn: "2026-11-17", validUntil: "2027-11-17" },
  { id: "cert-service", name: "Service cloud", courseId: "c-sales", issuedOn: "", validUntil: "" },
  { id: "cert-tech", name: "Technical Accreditation", courseId: "c-hardware", issuedOn: "2026-11-18", validUntil: "2027-11-18" },
];

export const contentAssets: ContentAsset[] = [
  { id: "a-doc", title: "Ithina Document", category: "Datasheets", fileType: "PDF", sizeKb: 504, updatedOn: "2026-12-04", owner: "Marketing" },
  { id: "a-warehouse", title: "Ithina Warehouse & Distribution", category: "Datasheets", fileType: "PDF", sizeKb: 536, updatedOn: "2026-12-04", owner: "Marketing", restricted: true },
  { id: "a-support", title: "Ithina Support", category: "Sales Enablement", fileType: "PDF", sizeKb: 74, updatedOn: "2026-12-04", owner: "Marketing" },
  { id: "a-solution", title: "Ithina solution offering", category: "Sales Enablement", fileType: "PDF", sizeKb: 68, updatedOn: "2026-12-04", owner: "Marketing" },
  { id: "a-doc2", title: "Ithina Document 2", category: "Technical Documentation", fileType: "PDF", sizeKb: 204, updatedOn: "2026-12-04", owner: "Partner Operations" },
];
