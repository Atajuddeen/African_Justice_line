import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUserContext, RoleCode } from '@justiceline/contracts';
import { PrismaService } from './prisma.service';

@Injectable()
export class TerritoryAccessService {
  constructor(private readonly prisma: PrismaService) {}

  isGlobalAdmin(user: AuthUserContext): boolean {
    return (
      user.roles.includes(RoleCode.GLOBAL_SUPER_ADMIN) ||
      user.roles.includes(RoleCode.GLOBAL_OPERATIONS_MANAGER)
    );
  }

  /**
   * Collects all descendant division IDs (including rootId) for a given division.
   */
  async getDescendantDivisionIds(rootId: string): Promise<string[]> {
    const result = new Set<string>([rootId]);
    let frontier = [rootId];
    while (frontier.length > 0) {
      const children = await this.prisma.administrativeDivision.findMany({
        where: { parentDivisionId: { in: frontier } },
        select: { id: true },
      });
      frontier = [];
      for (const c of children) {
        if (!result.has(c.id)) {
          result.add(c.id);
          frontier.push(c.id);
        }
      }
    }
    return Array.from(result);
  }

  /**
   * Enforces server-side territory access control.
   * Global admins pass; country/state/LGA/city admins must cover the target country/division.
   */
  async assertCanAccessTerritory(
    user: AuthUserContext,
    targetCountryId: string,
    targetDivisionId?: string | null,
  ): Promise<void> {
    if (this.isGlobalAdmin(user)) return;

    const matchingCountry = user.territories.filter((t) => t.countryId === targetCountryId);
    if (matchingCountry.length === 0) {
      throw new ForbiddenException(
        'Territory access denied: you are not authorised for this country.',
      );
    }

    // Whole-country assignment (divisionId === null) grants access to all divisions in that country
    if (matchingCountry.some((t) => t.divisionId === null)) {
      return;
    }

    if (!targetDivisionId) {
      throw new ForbiddenException(
        'Territory access denied: country-wide authority is required for this operation.',
      );
    }

    for (const t of matchingCountry) {
      if (t.divisionId) {
        const allowed = await this.getDescendantDivisionIds(t.divisionId);
        if (allowed.includes(targetDivisionId)) {
          return;
        }
      }
    }

    throw new ForbiddenException(
      'Territory access denied: target administrative division is outside your assigned territory.',
    );
  }

  /**
   * Returns a Prisma where-clause filter restricting records to the user's territories.
   */
  async getTerritoryFilter(
    user: AuthUserContext,
  ): Promise<{ countryId?: string | { in: string[] }; divisionId?: { in: string[] } }> {
    if (this.isGlobalAdmin(user)) return {};

    if (user.territories.length === 0) {
      return { countryId: '__NONE__' };
    }

    const countryWideIds = user.territories
      .filter((t) => t.divisionId === null)
      .map((t) => t.countryId);

    if (countryWideIds.length > 0) {
      return { countryId: { in: countryWideIds } };
    }

    const allDivIds = new Set<string>();
    const countryIds = new Set<string>();
    for (const t of user.territories) {
      countryIds.add(t.countryId);
      if (t.divisionId) {
        const desc = await this.getDescendantDivisionIds(t.divisionId);
        desc.forEach((id) => allDivIds.add(id));
      }
    }

    return {
      countryId: { in: Array.from(countryIds) },
      divisionId: { in: Array.from(allDivIds) },
    };
  }
}
