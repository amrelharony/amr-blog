import { reviewMetadata } from "@/lib/review-capacity";
import ReviewCapacity from "@/app/review-capacity/ReviewCapacity";

export const metadata = reviewMetadata("ar");

export default function Page() {
  return <ReviewCapacity lang="ar" />;
}
