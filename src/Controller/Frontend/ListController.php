<?php

declare(strict_types=1);

namespace WEM\GeoDataBundle\Controller\Frontend;

use Contao\Config;
use Contao\CoreBundle\DependencyInjection\Attribute\AsFrontendModule;
use Contao\CoreBundle\Exception\PageNotFoundException;
use Contao\Environment;
use Contao\Input;
use Contao\Model\Collection;
use Contao\ModuleModel;
use Contao\Pagination;
use Contao\Template;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;

#[AsFrontendModule(
    ListController::TYPE, 
    category: 'wem_geodata',
    template: 'mod_wem_geodata_list'
)]
class ListController extends ModuleController
{
    public const TYPE = 'wem_geodata_list';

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
        $this->limit = null;
        $this->offset = 0;
        $this->loadMap();

        // Maximum number of items
        if ($this->model->numberOfItems > 0) {
            $this->limit = (int) $this->model->numberOfItems;
        }

        $template->items = [];
        $template->moduleId = $this->model->id;

        // Retrieve filters
        $this->applyRequestFilters();

        if ($this->isAjaxRequest()) {
            $this->handleAjaxRequests();
        }

        $template->filters = $this->getFiltersModule();

        // Get the total number of items
        $total = $this->countItems();

        if ($total < 1) {
            return $template->getResponse();
        }

        // Split the results
        if ($this->model->perPage > 0 && (null === $this->limit || $this->limit > $this->model->perPage)) {
            // Adjust the overall limit
            if (null !== $this->limit) {
                $total = min($this->limit, $total);
            }

            // Get the current page
            $id = 'page_n'.$this->model->id;
            $page = (int) (Input::get($id) ?? 1);

            // Do not index or cache the page if the page number is outside the range
            if ($page < 1 || $page > max(ceil($total / $this->model->perPage), 1)) {
                throw new PageNotFoundException('Page not found: '.Environment::get('uri'));
            }

            // Set limit and offset
            $this->limit = (int) $this->model->perPage;
            $this->offset = ($page - 1) * $this->model->perPage;

            // Overall limit
            if ($this->offset + $this->limit > $total) {
                $this->limit = $total - $this->offset;
            }

            // Add the pagination menu
            $objPagination = new Pagination($total, $this->model->perPage, Config::get('maxPaginationLinks'), $id);
            $template->pagination = $objPagination->generate("\n  ");
        }

        $objItems = $this->findItems();

        // Add the items
        if ($objItems instanceof Collection) {
            $template->items = $this->parseItems($objItems);
        }

        return $template->getResponse();
    }
}
