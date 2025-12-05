import type { TSiteData, TtwitterMetaData, TMetadataIcons } from "@/types";

// edit the webmanifest file in /public to change the name, short_name, and icons in android
// in webmanifest, theme_color is the color of the app icon's background and
export const siteData: TSiteData = {
	favicon: "/favicon.svg", // .svg / .ico / .png
	name: "kokobun - Image Optimization Tool",
	shortName: "kokobun",
	publisher: "kokobun.ardastroid.com",
	baseUrl: import.meta.env.SITE, // make sure to change the link in astro.config.mjs
	description:
		"kokobun is image converter/optimization tool built with sharp, astro, bun and shadcn ui",
	ogImage: { src: "/ogImage.webp", alt: "kokobun", width: 1200, height: 630 },
	metadata_color: {
		light: "#fcc688",
		dark: "#fcc688",
	},
	author: {
		name: "Ard Astroid",
		url: "https://github.com/ardzero/",
	},
	keywords: [
		"Astro.build",
		"React",
		"Tailwind CSS",
		"Bun",
		"Shadcn UI",
		"TypeScript",
		"Zod",
	],

	robotsDefault: "index, follow", // { index: false, follow: false }
};

// these are defaults may get overwrited in specific routes
export const twitterMetaData: TtwitterMetaData = {
	card: "summary_large_image",
	title: siteData.name,
	description: siteData.description,
	image: siteData.ogImage.src,
	creator: "@darkidop", //twitter username of author
};

// By default, it uses the favicon mentioned at the top
export const icons: TMetadataIcons = {
	icon: siteData.favicon, // "/favicon.svg",
	shortcut: siteData.favicon, // "/favicon-16x16.png",
	apple: siteData.favicon, // "/apple-touch-icon.png",
};
