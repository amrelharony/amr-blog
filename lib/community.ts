// These public identifiers are shared with Amr's portfolio and book series.
// Canonicals are production URLs even on preview builds and the legacy alias.
export const SITE = "https://fintechbilinguals.amrelharony.com";
export const community = {
  url: SITE + "/",
  name: "Fintech Bilinguals",
  podcastFeed: "https://anchor.fm/s/111efacc4/podcast/rss",
  podcast: SITE + "/podcast",
  spotify: "https://open.spotify.com/show/08ztyXxTyUnh7HOIytwTRg",
  streams: "https://www.youtube.com/@amrmelharony/streams",
  books: "https://amrelharony.com/books",
  companyLinkedin: "https://eg.linkedin.com/company/fintech-bilinguals",
  authorLinkedin: "https://www.linkedin.com/in/amrelharony/",
};

export const author = {
  "@type": "Person",
  "@id": "https://amrelharony.com/#person",
  name: "Amr Elharony",
  url: "https://amrelharony.com/",
  image: "https://amrelharony.com/Assets/profile.jpg",
  sameAs: [
    community.authorLinkedin,
    "https://www.youtube.com/@amrmelharony",
    "https://adplist.org/mentors/amr-elharony",
    "https://bilingualexecutive.amrelharony.com/amr-elharony/",
  ],
};

const host = { "@id": author["@id"] };
export const publisher = {
  "@type": "Organization",
  "@id": community.url + "#community",
  name: community.name,
  url: community.url,
  logo: { "@type": "ImageObject", url: community.url + "icon.png" },
  sameAs: [community.companyLinkedin],
  founder: host,
};

export const podcast = {
  "@type": "PodcastSeries",
  "@id": community.url + "#podcast",
  name: community.name,
  url: community.podcast,
  sameAs: [community.spotify],
  publisher: { "@id": publisher["@id"] },
  creator: host,
  description: "Amr Elharony hosts conversations with people building financial services.",
};

export const website = {
  "@type": "WebSite",
  "@id": community.url + "#website",
  name: community.name,
  url: community.url,
  publisher: { "@id": publisher["@id"] },
  creator: host,
};

export const articles = {
  "@type": "CollectionPage",
  "@id": community.url + "#articles",
  url: community.url,
  name: community.name,
  author: host,
  isPartOf: { "@id": website["@id"] },
  publisher: { "@id": publisher["@id"] },
  mentions: { "@id": podcast["@id"] },
};

export const preview = {
  url: SITE + "/opengraph-image", width: 1200, height: 630,
  alt: "Fintech Bilinguals • Articles and podcast by Amr Elharony",
};

export function collectionMetadata(path: string, title: string, description: string) {
  return {
    title, description,
    alternates: { canonical: path },
    openGraph: {
      title, description, type: "website" as const, siteName: community.name, url: path, images: [preview],
    },
    twitter: { card: "summary_large_image" as const, title, description, images: [preview] },
  };
}
