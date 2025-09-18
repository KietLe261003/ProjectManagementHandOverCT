import React, { useState, useMemo, useEffect } from "react";
import { useFrappeGetDocList } from "frappe-react-sdk";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, Calendar, User, Folder, FolderOpen } from "lucide-react";
import { formatDistance } from "date-fns";
import type { project_phase } from "@/types/Todo/project_phase";
import type { PhaseDocument } from "@/types/Todo/PhaseDocument";
import DocumentStatusDialog from "./DocumentStatusDialog";

interface PhaseDocumentsProps {
  projectName: string;
  searchTerm?: string;
}

interface Phase {
  name: string;
  subject: string;
  project: string;
}

interface ProjectDocument {
  name: string;
  file_name: string;
  file_url: string;
  file_size: number;
  attached_to_doctype: string;
  attached_to_name: string;
  attached_to_field?: string;
  creation: string;
  owner: string;
  is_private: number;
}

const PhaseDocuments: React.FC<PhaseDocumentsProps> = ({
  projectName,
  searchTerm = "",
}) => {
  const [expandedPhases, setExpandedPhases] = useState<{
    [key: string]: boolean;
  }>({});
  const [detailedPhases, setDetailedPhases] = useState<project_phase[]>([]);
  const [loadingPhaseDetails, setLoadingPhaseDetails] = useState(false);
  const [selectedDocument, setSelectedDocument] =
    useState<PhaseDocument | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Fetch project phases
  const { data: phases } = useFrappeGetDocList<Phase>("project_phase", {
    fields: ["name", "subject", "project"],
    filters: [["project", "=", projectName]],
    limit: 0,
  });

  // Function to fetch phase details using fetch API
  const fetchPhaseDetails = async (phaseName: string) => {
    try {
      const response = await fetch(`/api/resource/project_phase/${phaseName}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      return result.data as any;
    } catch (error) {
      console.error(`Error fetching phase details for ${phaseName}:`, error);
      return null;
    }
  };

  // Fetch all phase details when phases change
  useEffect(() => {
    if (!phases || phases.length === 0) return;

    const fetchAllPhaseDetails = async () => {
      setLoadingPhaseDetails(true);
      const phaseDetailsArray: project_phase[] = [];

      const fetchPromises = phases.map(async (phase) => {
        const details = await fetchPhaseDetails(phase.name);
        if (details) {
          phaseDetailsArray.push(details as project_phase);
        }
        return details;
      });

      await Promise.all(fetchPromises);
      setDetailedPhases(phaseDetailsArray);
      setLoadingPhaseDetails(false);
    };

    fetchAllPhaseDetails();
  }, [phases]);

  const filteredPhaseDocs = useMemo(() => {
    if (!detailedPhases || !phases) return {};

    const phaseDocsMap: { [phaseId: string]: ProjectDocument[] } = {};

    phases.forEach((phase) => {
      const detailedPhase = detailedPhases.find((dp) => dp.name === phase.name);
      let docs: ProjectDocument[] = [];

      if (detailedPhase?.documents && Array.isArray(detailedPhase.documents)) {
        docs = detailedPhase.documents
          .map((doc: PhaseDocument) => ({
            name: doc.name || "",
            file_name: doc.documentname || "Unnamed Document",
            file_url: doc.templatelink || doc.fileupload || "",
            file_size: 0,
            attached_to_doctype: "Project Phase",
            attached_to_name: phase.name,
            attached_to_field: "documents",
            creation: doc.creation || new Date().toISOString(),
            owner: doc.owner || "",
            is_private: 0,
          }))
          .filter((doc) => {
            const matchesSearch = doc.file_name
              ?.toLowerCase()
              .includes(searchTerm.toLowerCase());
            return matchesSearch;
          });
      }

      if (docs.length > 0) {
        phaseDocsMap[phase.name] = docs;
      }
    });

    return phaseDocsMap;
  }, [detailedPhases, phases, searchTerm]);

  const togglePhaseExpansion = (phaseId: string) => {
    setExpandedPhases((prev) => ({
      ...prev,
      [phaseId]: !prev[phaseId],
    }));
  };

  const handleDownload = (fileUrl: string, fileName: string) => {
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDocumentClick = (originalDoc: PhaseDocument) => {
    setSelectedDocument(originalDoc);
    setIsModalOpen(true);
  };

  const handleStatusUpdate = async (newStatus: string) => {
    if (!selectedDocument) return;

    const response = await fetch(
      `/api/resource/PhaseDocument/${selectedDocument.name}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          status: newStatus,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Update local state
    const updatedPhases = [...detailedPhases];
    const phaseIndex = updatedPhases.findIndex((p) =>
      p.documents?.some((d) => d.name === selectedDocument.name)
    );
    if (phaseIndex !== -1) {
      const docIndex = updatedPhases[phaseIndex].documents?.findIndex(
        (d) => d.name === selectedDocument.name
      );
      if (
        docIndex !== undefined &&
        docIndex !== -1 &&
        updatedPhases[phaseIndex].documents
      ) {
        updatedPhases[phaseIndex].documents[docIndex].status = newStatus as any;
      }
    }
    setDetailedPhases(updatedPhases);
  };

  if (loadingPhaseDetails) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="text-gray-600 mt-2">Loading phase documents...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {phases &&
        phases.map((phase) => {
          const phaseDocs = filteredPhaseDocs[phase.name] || [];
          const isExpanded = expandedPhases[phase.name];
          const detailedPhase =
            detailedPhases.find((dp) => dp.name === phase.name) || phase;

          const detailedPhaseData = detailedPhases.find(
            (dp) => dp.name === phase.name
          );
          const totalRequiredDocs = detailedPhaseData?.documents?.length || 0;
          const pendingDocs =
            detailedPhaseData?.documents?.filter(
              (doc: PhaseDocument) => doc.status === "Chờ Duyệt"
            ).length || 0;
          const approvedDocs =
            detailedPhaseData?.documents?.filter(
              (doc: PhaseDocument) => doc.status === "Đã Duyệt"
            ).length || 0;
          const emptyDocs =
            detailedPhaseData?.documents?.filter(
              (doc: PhaseDocument) => doc.status === "Trống" || !doc.fileupload
            ).length || 0;

          return (
            <Card key={phase.name} className="py-1">
              <CardHeader
                className="cursor-pointer hover:bg-gray-50"
                onClick={() => togglePhaseExpansion(phase.name)}
              >
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {isExpanded ? (
                      <FolderOpen className="h-5 w-5 text-orange-600" />
                    ) : (
                      <Folder className="h-5 w-5 text-orange-600" />
                    )}
                    <div className="flex flex-col items-start">
                      <span>
                        Phase: {detailedPhase.subject || phase.subject}
                      </span>
                      {"details" in detailedPhase && detailedPhase?.details && (
                        <span className="text-sm text-gray-600 font-normal">
                          {detailedPhase.details}
                        </span>
                      )}
                      {"start_date" in detailedPhase &&
                        detailedPhase.start_date &&
                        detailedPhase.end_date && (
                          <span className="text-xs text-gray-500 font-normal">
                            {new Date(
                              detailedPhase.start_date
                            ).toLocaleDateString()}{" "}
                            -{" "}
                            {new Date(
                              detailedPhase.end_date
                            ).toLocaleDateString()}
                          </span>
                        )}
                    </div>
                    <div className="flex gap-1 flex-wrap">
                      <Badge variant="outline" className="text-xs">
                        Tổng: {totalRequiredDocs} docs
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="text-xs bg-red-100 text-red-800"
                      >
                        Cần nộp: {emptyDocs}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="text-xs bg-yellow-100 text-yellow-800"
                      >
                        Chờ duyệt: {pendingDocs}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="text-xs bg-green-100 text-green-800"
                      >
                        Đã duyệt: {approvedDocs}
                      </Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm">
                    {isExpanded ? "Collapse" : "Expand"}
                  </Button>
                </CardTitle>
              </CardHeader>

              {isExpanded && (
                <CardContent>
                  {phaseDocs.length === 0 ? (
                    <p className="text-gray-500 text-center py-4">
                      No documents found for this phase
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {phaseDocs.map((doc) => {
                        const originalDoc = detailedPhaseData?.documents?.find(
                          (d: PhaseDocument) => d.name === doc.name
                        );

                        return (
                          <div
                            key={doc.name}
                            className="border rounded-lg p-3 hover:shadow-md transition-shadow cursor-pointer bg-white"
                            onClick={() =>
                              originalDoc && handleDocumentClick(originalDoc)
                            }
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <div className="flex-1 min-w-0">
                                  <p
                                    className="font-medium text-sm truncate"
                                    title={doc.file_name}
                                  >
                                    {doc.file_name}
                                  </p>
                                  <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                                    <User className="h-3 w-3" />
                                    <span>{doc.owner}</span>
                                    <span>•</span>
                                    <Calendar className="h-3 w-3" />
                                    <span>
                                      {formatDistance(
                                        new Date(doc.creation),
                                        new Date(),
                                        { addSuffix: true }
                                      )}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                {originalDoc?.templatelink && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-xs h-7 bg-blue-100 hover:bg-blue-200 text-blue-700 border-blue-300"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownload(
                                        originalDoc.templatelink!,
                                        `Template_${doc.file_name}`
                                      );
                                    }}
                                  >
                                    <Download className="h-3 w-3 mr-1" />
                                    Mẫu
                                  </Button>
                                )}

                                {originalDoc?.fileupload && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-xs h-7 bg-green-100 hover:bg-green-200 text-green-700 border-green-300"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDownload(
                                        originalDoc.fileupload!,
                                        doc.file_name
                                      );
                                    }}
                                  >
                                    <Download className="h-3 w-3 mr-1" />
                                    File
                                  </Button>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {originalDoc?.status && (
                                  <Badge
                                    variant="outline"
                                    className={`${
                                      originalDoc.status === "Đã Duyệt"
                                        ? "bg-green-100 text-green-800"
                                        : originalDoc.status === "Chờ Duyệt"
                                        ? "bg-yellow-100 text-yellow-800"
                                        : originalDoc.status === "Nháp"
                                        ? "bg-blue-100 text-blue-800"
                                        : "bg-gray-100 text-gray-800"
                                    }`}
                                  >
                                    {originalDoc.status}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}

      <DocumentStatusDialog
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedDocument(null);
        }}
        document={selectedDocument}
        onStatusUpdate={handleStatusUpdate}
      />
    </div>
  );
};

export default PhaseDocuments;
