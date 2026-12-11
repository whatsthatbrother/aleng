import { getCuratedResources, getStudyGuides } from "@aleng/content";
import { ResourcesCatalog } from "@/features/resources/resources-catalog";

export default function ResourcesPage() {
  const resources = getCuratedResources();
  const studyGuides = getStudyGuides();

  return <ResourcesCatalog resources={resources} studyGuides={studyGuides} />;
}
