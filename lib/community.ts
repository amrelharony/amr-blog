// These public identifiers are shared with Amr's portfolio and book series.
export const community = {
  url: "https://blog.amrelharony.com/",
  name: "Fintech Bilinguals",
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
  url: community.spotify,
  creator: host,
  description: "Amr Elharony hosts conversations with people building financial services.",
};

export const blog = {
  "@type": "Blog",
  "@id": community.url + "#blog",
  url: community.url,
  name: community.name,
  author: host,
  publisher: { "@id": publisher["@id"] },
  mentions: { "@id": podcast["@id"] },
};
