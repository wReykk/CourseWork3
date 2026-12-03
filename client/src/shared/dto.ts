/** Server DTOs, word for word from docs/api.md. Shared by main, preload and renderer. */

export type UUID = string
export type ISODate = string
export type AudioFormat = 'MP3' | 'FLAC' | 'WAV' | 'OGG' | 'OPUS' | 'AAC'
export type UserRole = 'LISTENER' | 'ADMIN'

export interface UserDto {
  id: UUID
  username: string
  email: string
  role: UserRole
}
export interface AuthResponse {
  accessToken: string
  refreshToken: string
  user: UserDto
}

export interface ArtistRef {
  id: UUID
  name: string
}
export interface AlbumRef {
  id: UUID
  title: string
  coverUrl: string | null
}
export interface AudioFileDto {
  id: UUID
  format: AudioFormat
  codec: string | null
  bitrateKbps: number | null
  sampleRateHz: number | null
  sizeBytes: number
}
export interface TrackDto {
  id: UUID
  title: string
  artists: ArtistRef[]
  album: AlbumRef | null
  trackNumber: number | null
  durationSec: number
  genres: string[]
  files: AudioFileDto[]
  liked: boolean
}
export interface AlbumDto {
  id: UUID
  title: string
  releaseYear: number | null
  coverUrl: string | null
  artists: ArtistRef[]
  tracks: TrackDto[]
}
export interface ArtistDto {
  id: UUID
  name: string
  bio: string | null
  albums: AlbumRef[]
  topTracks: TrackDto[]
}
export interface GenreDto {
  id: UUID
  name: string
  /** How many tracks the genre has (only genres with tracks are listed). */
  trackCount: number
}
export interface PageDto<T> {
  items: T[]
  page: number
  size: number
  total: number
}
export interface SearchResultDto {
  tracks: TrackDto[]
  artists: ArtistRef[]
  albums: AlbumRef[]
}

export interface PlaylistSummaryDto {
  id: UUID
  title: string
  coverUrl: string | null
  trackCount: number
  version: number
  updatedAt: ISODate
}
/** A file of the playlist owner's computer: the server stores only its path and tags. */
export interface LocalItemDto {
  path: string
  title: string
  artist: string
  durationSec: number
  format: AudioFormat
}
/** Exactly one of `track` (a catalog track) and `local` (a file of the owner's computer) is set. */
export interface PlaylistItemDto {
  id: UUID
  position: number
  track: TrackDto | null
  local: LocalItemDto | null
  addedAt: ISODate
}
export interface PlaylistDto {
  id: UUID
  title: string
  description: string | null
  isPublic: boolean
  version: number
  updatedAt: ISODate
  items: PlaylistItemDto[]
  totalDurationSec: number
}
export type ItemOperation =
  | { type: 'ADD'; trackId?: UUID; local?: LocalItemDto; position?: number | null }
  | { type: 'REMOVE'; itemId: UUID }
  | { type: 'MOVE'; itemId: UUID; toPosition: number }
export interface PlaylistImportResult {
  playlist: PlaylistDto
  skipped: string[]
}

export interface HistoryEntryDto {
  id: UUID
  track: TrackDto
  playedAt: ISODate
  listenedSec: number
}

export interface EqPresetDto {
  id: UUID
  name: string
  preampDb: number
  bandGains: number[]
  builtIn: boolean
}
export interface EqPresetRequest {
  name: string
  preampDb: number
  bandGains: number[]
}

export type RepeatMode = 'OFF' | 'ALL' | 'ONE'
export interface QueueItemDto {
  kind: 'CATALOG' | 'LOCAL'
  trackId?: UUID | null
  localPath?: string | null
  title?: string | null
}
export interface EqStateDto {
  enabled: boolean
  presetId: UUID | null
  preampDb: number
  bandGains: number[]
}
export interface PlayerStateDto {
  currentItem: QueueItemDto | null
  positionSec: number
  volume: number
  shuffle: boolean
  repeatMode: RepeatMode
  queue: QueueItemDto[]
  /** Tracks queued with "Відтворити наступним" / "Додати в чергу"; absent in states saved by older versions. */
  upNext?: QueueItemDto[]
  eq: EqStateDto | null
  updatedAt: ISODate
}

export interface ImportResult {
  imported: TrackDto[]
  skipped: string[]
}
export interface AdminUserDto {
  id: UUID
  username: string
  email: string
  role: UserRole
  blocked: boolean
  createdAt: ISODate
}
export interface FormatStatistics {
  byFormat: Record<AudioFormat, { count: number; totalBytes: number }>
  losslessCount: number
  lossyCount: number
}
export interface TrackUpdateRequest {
  title?: string
  trackNumber?: number
  artists?: string[]
  genres?: string[]
}
export interface AlbumUpdateRequest {
  title?: string
  releaseYear?: number
}
export interface ArtistUpdateRequest {
  name?: string
  bio?: string
}
