import { singleton, inject } from "tsyringe";
import { BackendClient } from "~/lib/backend-client";

export type Public<T> = Omit<T, "visible">;

export interface DBCharacter {
  id: number;
  name: string;
  nameJa?: string | null;
  slug?: string | null;
  ki: string | null;
  maxKi: string | null;
  race: string | null;
  gender: string | null;
  description: string | null;
  image: string | null;
  portraitXv2?: string | null;
  affiliation: string | null;
  originPlanetId: number | null;
  [key: string]: unknown;
}

export interface DBPlanet {
  id: number;
  name: string;
  isDestroyed: boolean | null;
  description: string | null;
  image: string | null;
  [key: string]: unknown;
}

export interface DBTransformation {
  id: number;
  name: string;
  image: string | null;
  ki: string | null;
  characterId: number | null;
  [key: string]: unknown;
}

export interface DBMovie {
  id: number;
  slug: string;
  title: string;
  titleFr?: string | null;
  titleJa?: string | null;
  releaseYear?: number | null;
  durationMin?: number | null;
  synopsis?: string | null;
  image?: string | null;
  [key: string]: unknown;
}

export interface DBTechnique {
  id: number;
  slug: string;
  name: string;
  nameJa?: string | null;
  type?: string | null;
  description?: string | null;
  creatorId?: number | null;
  image?: string | null;
  [key: string]: unknown;
}

export interface DBGame {
  id: number;
  slug: string;
  title: string;
  releaseYear?: number | null;
  platforms?: string | null;
  genre?: string | null;
  developer?: string | null;
  synopsis?: string | null;
  image?: string | null;
  [key: string]: unknown;
}

export interface DBMangaVolume {
  id: number;
  series: string;
  number: number;
  title?: string | null;
  titleJa?: string | null;
  releaseDate?: string | null;
  chaptersRange?: string | null;
  synopsis?: string | null;
  coverImage?: string | null;
  [key: string]: unknown;
}

export interface DBSaga {
  id: number;
  slug: string;
  name: string;
  series?: string | null;
  orderIndex?: number | null;
  description?: string | null;
  image?: string | null;
  [key: string]: unknown;
}

export interface DBArc {
  id: number;
  slug: string;
  name: string;
  sagaId?: number | null;
  orderIndex?: number | null;
  description?: string | null;
  image?: string | null;
  [key: string]: unknown;
}

export interface DBEpisode {
  id: number;
  slug?: string | null;
  series: string;
  numberInSeries: number;
  title: string | null;
  titleJa?: string | null;
  airDate?: string | number | null;
  synopsis?: string | null;
  image?: string | null;
  arcId?: number | null;
  [key: string]: unknown;
}

export interface DBMangaChapter {
  id: number;
  series: string;
  number: number;
  title?: string | null;
  volumeId?: number | null;
  [key: string]: unknown;
}

export interface DBNews {
  id: number;
  sourceId: string;
  sourceUrl: string;
  title: string;
  titleJa: string | null;
  excerpt: string | null;
  category: string | null;
  publishedAt: Date | string;
  fetchedAt: Date | string;
  image: string | null;
}

export interface DBRace {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  image?: string | null;
  [key: string]: unknown;
}

export interface DBTool {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
  url?: string | null;
  targetGameId?: number | null;
  [key: string]: unknown;
}

export interface CharacterWithRelations extends DBCharacter {
  transformations: DBTransformation[];
  originPlanet: DBPlanet | null;
  techniques: { characterId: number; techniqueId: number; technique: DBTechnique }[];
}

export type TechniqueWithCreator = DBTechnique & {
  creatorName: string | null;
  creatorImage: string | null;
};

@singleton()
export class WikiService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  async listTools(): Promise<DBTool[]> {
    return this.backend.rpcOr<DBTool[]>("wiki.listTools", {}, []);
  }

  async getTool(idOrSlug: string): Promise<(DBTool & { targetGame: DBGame | null }) | null> {
    return this.backend.rpcOr("wiki.getTool", { idOrSlug }, null);
  }

  async listAll(): Promise<DBCharacter[]> {
    return this.backend.rpcOr<DBCharacter[]>("wiki.listCharacters", {}, []);
  }

  async search(query: string, limit = 10): Promise<DBCharacter[]> {
    return this.backend.rpcOr<DBCharacter[]>("wiki.searchCharacters", { query, limit }, []);
  }

  async getCharacter(id: number): Promise<CharacterWithRelations | null> {
    return this.backend.rpcOr<CharacterWithRelations | null>("wiki.getCharacter", { id }, null);
  }

  async listTransformations(): Promise<DBTransformation[]> {
    return this.backend.rpcOr<DBTransformation[]>("wiki.listTransformations", {}, []);
  }

  async getTransformation(id: number): Promise<DBTransformation | null> {
    return this.backend.rpcOr<DBTransformation | null>("wiki.getTransformation", { id }, null);
  }

  async getPlanet(id: number): Promise<(DBPlanet & { characters: DBCharacter[] }) | null> {
    return this.backend.rpcOr("wiki.getPlanet", { id }, null);
  }

  async listPlanets(): Promise<DBPlanet[]> {
    return this.backend.rpcOr<DBPlanet[]>("wiki.listPlanets", {}, []);
  }

  async listRaces(): Promise<DBRace[]> {
    return this.backend.rpcOr<DBRace[]>("wiki.listRaces", {}, []);
  }

  async getRace(idOrSlug: string): Promise<(DBRace & { characters: DBCharacter[] }) | null> {
    return this.backend.rpcOr("wiki.getRace", { idOrSlug }, null);
  }

  async listByRace(race: string): Promise<DBCharacter[]> {
    return this.backend.rpcOr<DBCharacter[]>("wiki.listCharactersByRace", { race }, []);
  }

  async listTechniques(): Promise<TechniqueWithCreator[]> {
    return this.backend.rpcOr<TechniqueWithCreator[]>("wiki.listTechniques", {}, []);
  }

  async getTechnique(idOrSlug: string): Promise<TechniqueWithCreator | null> {
    return this.backend.rpcOr<TechniqueWithCreator | null>("wiki.getTechnique", { idOrSlug }, null);
  }

  async listSagas(): Promise<DBSaga[]> {
    return this.backend.rpcOr<DBSaga[]>("wiki.listSagas", {}, []);
  }

  async getSaga(idOrSlug: string): Promise<(DBSaga & { arcs: DBArc[] }) | null> {
    return this.backend.rpcOr("wiki.getSaga", { idOrSlug }, null);
  }

  async listArcs(): Promise<DBArc[]> {
    return this.backend.rpcOr<DBArc[]>("wiki.listArcs", {}, []);
  }

  async getArc(idOrSlug: string): Promise<(DBArc & { episodes: DBEpisode[] }) | null> {
    return this.backend.rpcOr("wiki.getArc", { idOrSlug }, null);
  }

  async getEpisodeById(id: number): Promise<DBEpisode | null> {
    return this.backend.rpcOr<DBEpisode | null>("wiki.getEpisodeById", { id }, null);
  }

  async getEpisode(series: string, number: number): Promise<DBEpisode | null> {
    return this.backend.rpcOr<DBEpisode | null>("wiki.getEpisode", { series, number }, null);
  }

  async listMangaVolumes(series: string): Promise<DBMangaVolume[]> {
    return this.backend.rpcOr<DBMangaVolume[]>("wiki.listMangaVolumes", { series }, []);
  }

  async getMangaVolume(
    series: string,
    number: number,
  ): Promise<(DBMangaVolume & { chapters: DBMangaChapter[] }) | null> {
    return this.backend.rpcOr("wiki.getMangaVolume", { series, number }, null);
  }

  async listMovies(): Promise<DBMovie[]> {
    return this.backend.rpcOr<DBMovie[]>("wiki.listMovies", {}, []);
  }

  async getMovie(idOrSlug: string): Promise<DBMovie | null> {
    return this.backend.rpcOr<DBMovie | null>("wiki.getMovie", { idOrSlug }, null);
  }

  async listGames(): Promise<DBGame[]> {
    return this.backend.rpcOr<DBGame[]>("wiki.listGames", {}, []);
  }

  async getGame(idOrSlug: string): Promise<DBGame | null> {
    return this.backend.rpcOr<DBGame | null>("wiki.getGame", { idOrSlug }, null);
  }

  async listNews(limit = 10): Promise<DBNews[]> {
    return this.backend.rpcOr<DBNews[]>("wiki.listNews", { limit }, []);
  }

  async count(): Promise<{
    characters: number;
    planets: number;
    transformations: number;
    movies: number;
    techniques: number;
    games: number;
    sagas: number;
    arcs: number;
    episodes: number;
    mangaVolumes: number;
    races: number;
    tools: number;
  }> {
    return this.backend.rpcOr(
      "wiki.count",
      {},
      {
        characters: 0,
        planets: 0,
        transformations: 0,
        movies: 0,
        techniques: 0,
        games: 0,
        sagas: 0,
        arcs: 0,
        episodes: 0,
        mangaVolumes: 0,
        races: 0,
        tools: 0,
      },
    );
  }

  async isSeeded(): Promise<boolean> {
    const counts = await this.count();
    return counts.characters > 0;
  }
}
