// SPDX-License-Identifier: Apache-2.0
import { singleton, inject } from "tsyringe";
import type {
  WikiCharacterRecord,
  WikiCharacterWithRelations,
  WikiPlanetRecord,
  WikiRaceRecord,
  WikiTechniqueRecord,
  WikiTransformationRecord,
} from "@aphrody/shenron-api/contract";
import { BackendClient } from "~/lib/backend-client";

export type DBCharacter = WikiCharacterRecord;
export type DBPlanet = WikiPlanetRecord;
export type DBTransformation = WikiTransformationRecord;
export type DBTechnique = WikiTechniqueRecord;
export type DBRace = WikiRaceRecord;
export type CharacterWithRelations = WikiCharacterWithRelations;

@singleton()
export class WikiService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  async search(query: string, limit = 10): Promise<DBCharacter[]> {
    return this.backend.rpcOr<DBCharacter[]>("wiki.searchCharacters", { query, limit }, []);
  }

  async getCharacter(id: number): Promise<CharacterWithRelations | null> {
    return this.backend.rpcOr<CharacterWithRelations | null>("wiki.getCharacter", { id }, null);
  }

  async getPlanet(id: number): Promise<(DBPlanet & { characters: DBCharacter[] }) | null> {
    return this.backend.rpcOr<(DBPlanet & { characters: DBCharacter[] }) | null>(
      "wiki.getPlanet",
      { id },
      null,
    );
  }

  async listPlanets(): Promise<DBPlanet[]> {
    return this.backend.rpcOr<DBPlanet[]>("wiki.listPlanets", {}, []);
  }

  async listRaces(): Promise<DBRace[]> {
    return this.backend.rpcOr<DBRace[]>("wiki.listRaces", {}, []);
  }

  async listByRace(race: string): Promise<DBCharacter[]> {
    return this.backend.rpcOr<DBCharacter[]>("wiki.listCharactersByRace", { race }, []);
  }
}
