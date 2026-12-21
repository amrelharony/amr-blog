import { reviewMetadata } from "@/lib/review-capacity";
import ReviewCapacity from "./ReviewCapacity";

export const metadata = reviewMetadata("en");

export default function Page() {
  return <ReviewCapacity lang="en" />;
}
