/** Hosts already approved for Next's image optimizer. */
export const imageRemotePatterns = [
  "images.unsplash.com",
  "api.dicebear.com",
  "www.gravatar.com",
  "avatars.githubusercontent.com",
  "media.licdn.com",
  "lh3.googleusercontent.com",
  `${process.env.S3_BUCKET}.s3.${process.env.S3_REGION ?? "eu-central-1"}.amazonaws.com`,
].map((hostname) => ({ protocol: /** @type {const} */ ("https"), hostname }));
