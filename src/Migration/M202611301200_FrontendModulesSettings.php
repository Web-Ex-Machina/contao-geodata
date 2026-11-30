<?php

declare(strict_types=1);

/*
 * Geodata Bundle for Contao Open Source CMS
 * @author     Web Ex Machina
 *
 * @see        https://github.com/Web-Ex-Machina/contao-geodata
 * @license    https://www.apache.org/licenses/LICENSE-2.0
 */

namespace WEM\GeoDataBundle\Migration;

use Contao\CoreBundle\Migration\AbstractMigration;
use Contao\CoreBundle\Migration\MigrationResult;
use Contao\StringUtil;
use Doctrine\DBAL\Connection;

/**
 * Convert the settings of the legacy frontend modules (bundle < 4.0)
 * to the ones used by the new fragment controllers.
 *
 * - "wem_display_map" modules become "wem_geodata_map" modules
 * - "wem_geodata_filters" (nofilters, inmap, above, below) becomes "wem_geodata_addFilters" + "wem_geodata_map_filters_position"
 * - "wem_geodata_filters_present" (list module) becomes "wem_geodata_addFilters"
 * - "wem_geodata_search" becomes "wem_geodata_addSearch"
 * - "wem_geodata_maps" (list module, multiple) becomes "wem_geodata_map" (first selected map)
 *
 * The map "list" setting cannot be converted automatically, as the new map module
 * needs a dedicated list module.
 */
class M202611301200_FrontendModulesSettings extends AbstractMigration
{
    private const OLD_MAP_TYPE = 'wem_display_map';

    private const NEW_MAP_TYPE = 'wem_geodata_map';

    private const LIST_TYPE = 'wem_geodata_list';

    public function __construct(
        private readonly Connection $connection,
    ) {
    }

    public function shouldRun(): bool
    {
        $schemaManager = $this->connection->createSchemaManager();

        if (! $schemaManager->tablesExist(['tl_module'])) {
            return false;
        }

        $columns = $schemaManager->listTableColumns('tl_module');

        // Wait for the new columns to be created
        foreach (['wem_geodata_map', 'wem_geodata_addfilters', 'wem_geodata_addsearch', 'wem_geodata_map_filters_position'] as $column) {
            if (! isset($columns[$column])) {
                return false;
            }
        }

        if ($this->countLegacyMapModules() > 0) {
            return true;
        }

        return isset($columns['wem_geodata_maps']) && [] !== $this->getLegacyListModules();
    }

    public function run(): MigrationResult
    {
        $columns = $this->connection->createSchemaManager()->listTableColumns('tl_module');
        $hasFilters = isset($columns['wem_geodata_filters']);
        $hasSearch = isset($columns['wem_geodata_search']);
        $hasFiltersPresent = isset($columns['wem_geodata_filters_present']);
        $nbMaps = 0;
        $nbLists = 0;

        // Map modules
        $modules = $this->connection->fetchAllAssociative(
            'SELECT * FROM tl_module WHERE type = ?',
            [self::OLD_MAP_TYPE]
        );

        foreach ($modules as $module) {
            $set = ['type' => self::NEW_MAP_TYPE];

            if ($hasFilters && \in_array($module['wem_geodata_filters'], ['inmap', 'above', 'below'], true)) {
                $set['wem_geodata_addFilters'] = '1';
                $set['wem_geodata_map_filters_position'] = $module['wem_geodata_filters'];
                $set['wem_geodata_addSearch'] = $hasSearch ? (string) $module['wem_geodata_search'] : '';
            }

            $this->connection->update('tl_module', $set, ['id' => $module['id']]);
            ++$nbMaps;
        }

        // List modules
        if (isset($columns['wem_geodata_maps'])) {
            foreach ($this->getLegacyListModules() as $module) {
                $maps = StringUtil::deserialize($module['wem_geodata_maps'], true);
                $set = ['wem_geodata_map' => (int) reset($maps)];

                if ($hasFiltersPresent && $module['wem_geodata_filters_present']) {
                    $set['wem_geodata_addFilters'] = '1';
                    $set['wem_geodata_addSearch'] = $hasSearch ? (string) $module['wem_geodata_search'] : '';
                }

                $this->connection->update('tl_module', $set, ['id' => $module['id']]);
                ++$nbLists;
            }
        }

        return $this->createResult(
            true,
            \sprintf('%d geodata map module(s) and %d geodata list module(s) converted.', $nbMaps, $nbLists)
        );
    }

    private function countLegacyMapModules(): int
    {
        return (int) $this->connection->fetchOne(
            'SELECT COUNT(*) FROM tl_module WHERE type = ?',
            [self::OLD_MAP_TYPE]
        );
    }

    /**
     * List modules still using the legacy "wem_geodata_maps" setting.
     */
    private function getLegacyListModules(): array
    {
        $modules = $this->connection->fetchAllAssociative(
            'SELECT * FROM tl_module WHERE type = ? AND wem_geodata_map = 0 AND wem_geodata_maps IS NOT NULL',
            [self::LIST_TYPE]
        );

        return array_values(array_filter(
            $modules,
            static fn (array $module): bool => (int) (StringUtil::deserialize($module['wem_geodata_maps'], true)[0] ?? 0) > 0
        ));
    }
}
