<?php

declare(strict_types=1);

namespace WEM\GeoDataBundle\Controller\Frontend;

use Contao\CoreBundle\DependencyInjection\Attribute\AsFrontendModule;
use Contao\CoreBundle\Exception\PageNotFoundException;
use Contao\CoreBundle\Routing\ContentUrlGenerator;
use Contao\CoreBundle\Routing\ResponseContext\HtmlHeadBag\HtmlHeadBag;
use Contao\CoreBundle\Routing\ResponseContext\JsonLd\ContaoPageSchema;
use Contao\CoreBundle\Routing\ResponseContext\JsonLd\JsonLdManager;
use Contao\CoreBundle\Util\UrlUtil;
use Contao\Environment;
use Contao\Input;
use Contao\ModuleModel;
use Contao\PageModel;
use Contao\Template;
use Contao\System;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use WEM\GeoDataBundle\Model\MapItem;

#[AsFrontendModule(
    ReaderController::TYPE, 
    category: 'wem_geodata',
    template: 'mod_wem_geodata_reader'
)]
class ReaderController extends ModuleController
{
    public const TYPE = 'wem_geodata_reader';
    protected MapItem $mapitem;

    public function __construct(
        private readonly ContentUrlGenerator $contentUrlGenerator,
    ) {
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

        $item = $this->findItem();

        if (null === $item) {
            throw new PageNotFoundException('Page not found: '.Environment::get('uri'));
        }

        $this->mapitem = $item;

        if ($this->isAjaxRequest()) {
            $this->handleAjaxRequests();
        }

        if ($this->model->overviewPage && ($overviewPage = PageModel::findById($this->model->overviewPage))) {
            $template->referer = $this->contentUrlGenerator->generate($overviewPage);
            $template->back = $this->model->customLabel ?: ($GLOBALS['TL_LANG']['MSC']['goBack'] ?? '');
        }

        // Overwrite the page metadata
        $responseContext = System::getContainer()->get('contao.routing.response_context_accessor')->getResponseContext();

        if ($responseContext?->has(HtmlHeadBag::class)) {
            $htmlHeadBag = $responseContext->get(HtmlHeadBag::class);
            $htmlDecoder = System::getContainer()->get('contao.string.html_decoder');

            if ($this->mapitem->pageTitle) {
                $htmlHeadBag->setTitle($this->mapitem->pageTitle);
            } elseif ($this->mapitem->title) {
                $htmlHeadBag->setTitle($this->mapitem->title);
            }

            if ($this->mapitem->description) {
                $htmlHeadBag->setMetaDescription($htmlDecoder->inputEncodedToPlainText($this->mapitem->description));
            } elseif ($this->mapitem->teaser) {
                $htmlHeadBag->setMetaDescription($htmlDecoder->htmlToPlainText($this->mapitem->teaser));
            }

            if ($this->mapitem->robots) {
                $htmlHeadBag->setMetaRobots($this->mapitem->robots);
            }

            if ($this->mapitem->canonicalLink) {
                $url = System::getContainer()->get('contao.insert_tag.parser')->replaceInline($this->mapitem->canonicalLink);

                // Ensure absolute links
                if (!preg_match('#^https?://#', $url)) {
                    if (!$request = System::getContainer()->get('request_stack')->getCurrentRequest()) {
                        throw new \RuntimeException('The request stack did not contain a request');
                    }

                    $url = UrlUtil::makeAbsolute($url, $request->getUri());
                }

                $htmlHeadBag->setCanonicalUri($url);
            }
        }

        // Update the JSON+LD "searchIndexer" setting
        if ($this->mapitem->searchIndexer && $responseContext?->has(JsonLdManager::class)) {
            $pageSchema = $responseContext->get(JsonLdManager::class)->getGraphForSchema(JsonLdManager::SCHEMA_CONTAO)->get(ContaoPageSchema::class);
            $pageSchema->setSearchIndexer($this->mapitem->searchIndexer);
        }

        // Add the articles
        $template->item = $this->parseItem($this->mapitem);
        $template->moduleId = $this->model->id;

        return $template->getResponse();
    }

    protected function findItem(): MapItem|null
    {
        $alias = Input::get('auto_item', false, true);

        if (null === $alias || '' === $alias) {
            return null;
        }

        $item = MapItem::findByIdOrAlias($alias);

        // Only display published items of the configured map (unless previewing)
        if (
            !$item instanceof MapItem
            || (int) $item->pid !== (int) $this->map->id
            || (!$item->isPublishedForTimestamp() && !System::getContainer()->get('contao.security.token_checker')->isPreviewMode())
        ) {
            return null;
        }

        return $item;
    }
}
