<?php

declare(strict_types=1);

namespace WEM\GeoDataBundle\Controller\Frontend;

use Contao\CoreBundle\DependencyInjection\Attribute\AsFrontendModule;
use Contao\Model\Collection;
use Contao\ModuleModel;
use Contao\Template;
use Contao\System;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;

#[AsFrontendModule(
    MapController::TYPE, 
    category: 'wem_geodata',
    template: 'mod_wem_geodata_map'
)]
class MapController extends ModuleController
{
    public const TYPE = 'wem_geodata_map';

    public function __construct() 
    {
        parent::__construct();
    }

    /**
     * Generate the module.
     */
    protected function getResponse(Template $template, ModuleModel $model, Request $request): Response
    {
        $this->model = $model;
        $this->request = $request;
        $this->loadMap();

        $this->config['onlyWithCoords'] = 1;
        $this->limit = 0;
        $this->offset = 0;
        $this->options = [];

        // Apply the filters sent in the request
        $this->applyRequestFilters();

        if ($this->isAjaxRequest()) {
            $this->handleAjaxRequests();
        }

        $this->service->loadMapAssets();

        $nbItems = $this->countItems();
        $nbItemsToForceAjaxLoading = (int) $this->model->wem_geodata_map_nbItemsToForceAjaxLoading;
        $blnLoadInAjax = 0 !== $nbItemsToForceAjaxLoading && $nbItems > $nbItemsToForceAjaxLoading;

        $arrItems = [];
        $arrMarkers = [];
        $strFilters = '';

        // If we do not load data in ajax, retrieve items now
        if (!$blnLoadInAjax) {
            // Get locations
            $objItems = $this->findItems();
            $arrItems = $objItems instanceof Collection ? $this->formatItems($objItems) : [];

            // Now we retrieved all the locations, we will regroup the close ones into one
            $arrMarkers = $this->buildMarkers($arrItems);

            // Build filters
            $strFilters = $this->getFiltersModule();
        }

        $template->blnLoadInAjax = $blnLoadInAjax;
        $template->nbItems = $nbItems;
        $template->nbItemsPerRequest = $nbItemsToForceAjaxLoading;
        $template->list = $this->getListModule();
        $template->list_position = $this->model->wem_geodata_addList ? $this->model->wem_geodata_map_list_position : 'nolist';
        $template->filters = (bool) $this->model->wem_geodata_addFilters;
        $template->filters_html = $strFilters;
        $template->filters_position = $this->model->wem_geodata_map_filters_position;
        $template->categories = $this->getCategories();
        $template->markers = $arrMarkers;
        $template->locations = $arrItems;
        $template->mapProvider = $this->map->mapProvider;
        $template->geocodingProvider = $this->map->geocodingProvider;
        $template->config = $this->map->getConfig();
        $template->moduleId = $this->model->id;
        $template->rt = System::getContainer()->get('contao.csrf.token_manager')->getDefaultTokenValue();
        
        return $template->getResponse();
    }

    protected function buildMarkers(array $arrLocations): array
    {
        $arrMarkers = [];

        foreach ($arrLocations as $l) {
            $arrMarkers[] = [
                'lat' => $l['lat'],
                'lng' => $l['lng'],
                'continent' => $l['continent'],
                'country' => $l['country'],
                'items' => [
                    0 => $l,
                ],
            ];
        }

        return $arrMarkers;
    }
}
