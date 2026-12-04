import type { HttpClient } from './http'
import type {
  AdminUserDto,
  AlbumDto,
  AlbumUpdateRequest,
  ArtistDto,
  ArtistUpdateRequest,
  EqPresetDto,
  EqPresetRequest,
  FormatStatistics,
  GenreDto,
  HistoryEntryDto,
  ImportResult,
  ItemOperation,
  PageDto,
  PlayerStateDto,
  PlaylistDto,
  PlaylistImportResult,
  PlaylistSummaryDto,
  SearchResultDto,
  TrackDto,
  TrackUpdateRequest,
  UserDto
} from './types'

export interface PageQuery {
  page?: number
  size?: number
}

/** Every server endpoint from docs/api.md, grouped as in that document. Auth calls live in Session. */
export function createApi(http: HttpClient) {
  return {
    catalog: {
      tracks: (q: PageQuery & { genre?: string } = {}) => http.get<PageDto<TrackDto>>('/api/tracks', { ...q }),
      track: (id: string) => http.get<TrackDto>(`/api/tracks/${id}`),
      albums: (q: PageQuery = {}) => http.get<PageDto<AlbumDto>>('/api/albums', { ...q }),
      album: (id: string) => http.get<AlbumDto>(`/api/albums/${id}`),
      artists: (q: PageQuery = {}) => http.get<PageDto<ArtistDto>>('/api/artists', { ...q }),
      artist: (id: string) => http.get<ArtistDto>(`/api/artists/${id}`),
      genres: () => http.get<GenreDto[]>('/api/genres'),
      search: (q: string) => http.get<SearchResultDto>('/api/search', { q })
    },
    playlists: {
      list: () => http.get<PlaylistSummaryDto[]>('/api/playlists'),
      create: (body: { title?: string; description?: string | null }) =>
        http.post<PlaylistDto>('/api/playlists', body),
      get: (id: string) => http.get<PlaylistDto>(`/api/playlists/${id}`),
      update: (
        id: string,
        body: { title?: string; description?: string | null; isPublic?: boolean; version: number }
      ) => http.patch<PlaylistDto>(`/api/playlists/${id}`, body),
      remove: (id: string) => http.del(`/api/playlists/${id}`),
      applyOperations: (id: string, version: number, operations: ItemOperation[]) =>
        http.patch<PlaylistDto>(`/api/playlists/${id}/items`, { version, operations }),
      exportM3u: (id: string) => http.text(`/api/playlists/${id}/export.m3u`),
      importM3u: (file: File, title?: string) => {
        const form = new FormData()
        form.append('file', file, file.name)
        if (title) {
          form.append('title', title)
        }
        return http.upload<PlaylistImportResult>('/api/playlists/import', form)
      }
    },
    me: {
      get: () => http.get<UserDto>('/api/me'),
      like: (trackId: string) => http.put<void>(`/api/me/likes/${trackId}`),
      unlike: (trackId: string) => http.del(`/api/me/likes/${trackId}`),
      likes: (q: PageQuery = {}) => http.get<PageDto<TrackDto>>('/api/me/likes', { ...q }),
      recordListen: (trackId: string, listenedSec: number) =>
        http.post<void>('/api/me/history', { trackId, listenedSec }),
      history: (limit = 50) => http.get<HistoryEntryDto[]>('/api/me/history', { limit })
    },
    eq: {
      list: () => http.get<EqPresetDto[]>('/api/eq-presets'),
      create: (body: EqPresetRequest) => http.post<EqPresetDto>('/api/eq-presets', body),
      update: (id: string, body: EqPresetRequest) => http.put<EqPresetDto>(`/api/eq-presets/${id}`, body),
      remove: (id: string) => http.del(`/api/eq-presets/${id}`)
    },
    playerState: {
      /** `null` when the user has never saved a state (204). */
      get: async () => (await http.get<PlayerStateDto | undefined>('/api/me/player-state')) ?? null,
      save: (state: PlayerStateDto) => http.put<PlayerStateDto>('/api/me/player-state', state)
    },
    admin: {
      upload: (files: File[]) => {
        const form = new FormData()
        files.forEach((f) => form.append('files', f, f.name))
        return http.upload<ImportResult>('/api/admin/tracks', form)
      },
      updateTrack: (id: string, body: TrackUpdateRequest) => http.patch<TrackDto>(`/api/admin/tracks/${id}`, body),
      deleteTrack: (id: string) => http.del(`/api/admin/tracks/${id}`),
      updateAlbum: (id: string, body: AlbumUpdateRequest) => http.patch<AlbumDto>(`/api/admin/albums/${id}`, body),
      updateArtist: (id: string, body: ArtistUpdateRequest) =>
        http.patch<ArtistDto>(`/api/admin/artists/${id}`, body),
      users: () => http.get<AdminUserDto[]>('/api/admin/users'),
      setBlocked: (id: string, blocked: boolean) => http.patch<AdminUserDto>(`/api/admin/users/${id}`, { blocked }),
      formatStats: () => http.get<FormatStatistics>('/api/admin/stats/formats')
    }
  }
}

export type Api = ReturnType<typeof createApi>
