/**
 * The body of POST /api/links.
 *
 * Both the first-screen box and the full form build this object. Empty optional fields are omitted, and
 * nothing outside the existing field list is ever added: the server contract is the one this client
 * already speaks.
 */

export const CREATE_LINK_FIELDS = [
  "original_url",
  "upload_id",
  "short_code",
  "title",
  "description",
  "domain",
  "password",
  "expires_at",
  "folder_id",
  "tag_ids",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ios_url",
  "android_url",
] as const;

export type CreateLinkField = (typeof CREATE_LINK_FIELDS)[number];

export interface CreateLinkBody {
  original_url: string;
  upload_id?: number;
  short_code?: string;
  title?: string;
  description?: string;
  domain?: string;
  password?: string;
  expires_at?: string;
  folder_id?: number;
  tag_ids?: number[];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  ios_url?: string;
  android_url?: string;
}

export interface CreateLinkInput {
  originalUrl: string;
  uploadId?: number | null;
  title?: string;
  description?: string;
  domain?: string;
  shortCode?: string;
  password?: string;
  /** The value the datetime control already submits; not reformatted into a new field. */
  expiresAt?: string;
  folderId?: number | null;
  tagIds?: number[];
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  iosUrl?: string;
  androidUrl?: string;
}

function filled(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function buildCreateLinkBody(input: CreateLinkInput): CreateLinkBody {
  const body: CreateLinkBody = { original_url: input.originalUrl };
  if (input.uploadId) body.upload_id = input.uploadId;
  const shortCode = filled(input.shortCode);
  const title = filled(input.title);
  const description = filled(input.description);
  const domain = filled(input.domain);
  const password = filled(input.password);
  const expiresAt = filled(input.expiresAt);
  const iosUrl = filled(input.iosUrl);
  const androidUrl = filled(input.androidUrl);
  const utmSource = filled(input.utmSource);
  const utmMedium = filled(input.utmMedium);
  const utmCampaign = filled(input.utmCampaign);
  const utmTerm = filled(input.utmTerm);
  const utmContent = filled(input.utmContent);
  if (shortCode) body.short_code = shortCode;
  if (title) body.title = title;
  if (description) body.description = description;
  if (domain) body.domain = domain;
  if (password) body.password = password;
  if (expiresAt) body.expires_at = expiresAt;
  if (input.folderId) body.folder_id = input.folderId;
  if (input.tagIds && input.tagIds.length > 0) body.tag_ids = input.tagIds;
  if (utmSource) body.utm_source = utmSource;
  if (utmMedium) body.utm_medium = utmMedium;
  if (utmCampaign) body.utm_campaign = utmCampaign;
  if (utmTerm) body.utm_term = utmTerm;
  if (utmContent) body.utm_content = utmContent;
  if (iosUrl) body.ios_url = iosUrl;
  if (androidUrl) body.android_url = androidUrl;
  return body;
}
