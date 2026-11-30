var geodata               = geodata || {};
geodata.map               = {};
geodata.locations         = {};
geodata.config            = {};
geodata.filters           = {};
geodata.markers           = {
	all: [],
	current: [],
	config:{},
	categories:{}
};
geodata.markersInList     = {
	all: [],
	current: [],
};
geodata.blnLoadInAjax     = false;
geodata.loaded = {
	map     : false,
	markers : false,
	list    : false,
	filters : false,
}
geodata.nbItems           = 0;
geodata.nbItemsPerRequest = 100;
geodata.functions         = {};
geodata.callbacks         = {};
geodata.ajax              = {};
geodata.utils             = {};
geodata.debug             = false;
geodata.selectors         = {
	list        : '.geodata__map__list__container, .geodata__map__list',
	listWrapper : '.geodata__list__wrapper, .geodata__map__list__wrapper',
	listItem    : '.geodata__list__item, .geodata__map__list__item',
	filters     : '.geodata__map__filters__container',
	filter      : '.filter',
};


const delay_check = 100;
var mapModuleID;
var rt;

window.addEventListener("load", function(e) {
    geodata.utils.log(geodata);
    geodata.functions.init().then(r=>{
    	// if ($list) $list.addClass('active');
    	// if ($filters) $filters.addClass('active');
    });
});

geodata.functions.init = function(){
	return new Promise(function(resolve,reject){
	    $map            = $('.geodata__map__container');
	    $legend         = $('.geodata__map__legend');
	    $toggleLegend   = $('.geodata__map__legend__toggler');
	    $list           = $(geodata.selectors.list);
	    $listToggler    = $('.geodata__map__list__toggler');
	    $filters	    = null;
	    $filtersToggler	= null;
	    

	    // MAP
	    geodata.functions.initMap().then((r)=>{
	    	geodata.utils.log(r);
	    	geodata.loaded.map = true;
	    })

	    // LIST
	    let loop_list = setInterval(function(){
	    	// geodata.utils.log('checkin list loading');
	    	if (geodata.loaded.list === true) {
				clearInterval(loop_list);
		    	$list           = $(geodata.selectors.list);
		    	$listToggler    = $('.geodata__map__list__toggler');
			    if ($list.length) {
			    	if ($listToggler.length) {
				    	$listToggler.bind('click', function(){
				    		$list.toggleClass('active');
				    		if ($legend.length) 
				    			$legend.removeClass('active');
				    	});
			    	}
			    	$list.on('click', geodata.selectors.listItem, function(e) {
			    		geodata.functions.selectMapItem($(this).data('id'));
			    	});
			    }
				geodata.utils.log('list init done');
			}
	    },delay_check);

	    // MARKERS
	    let loop_markers = setInterval(function(){
	    	// geodata.utils.log('checkin markers loaded');
	    	if (geodata.loaded.markers === true) {
	    		clearInterval(loop_markers);
	    		geodata.utils.log('markers init done');
	    	} else if (geodata.loaded.map === true && geodata.loaded.filters === true && geodata.loaded.markers === false && geodata.loaded.list === false){
		    	if (geodata.blnLoadInAjax) {
		    		geodata.loaded.list = 'pending';
		    		geodata.loaded.markers = 'pending';
		    		geodata.functions.getLocations().then((r)=>{
		    			geodata.utils.log(r);
		    			geodata.loaded.list = true;
		    			geodata.loaded.markers = true;
		    		}).catch((r)=>{
		    			geodata.utils.log(r);
		    			geodata.loaded.list = 'failed';
		    			geodata.loaded.markers = 'failed';
		    		});
		    	} else {
		    		geodata.loaded.list	= true;
		    		geodata.loaded.markers = 'pending';
		    		geodata.functions.addMarkers(geodata.locations,true,true).then(r=>{
			    		geodata.loaded.markers	= true;
		    		});
		    	}
	    	}
	    },delay_check);

	    // FILTERS
	    let loop_filters = setInterval(function(){
	    	// geodata.utils.log('checkin filters loading');
	    	if (geodata.loaded.filters === true) {
				clearInterval(loop_filters);
	    	} else if(geodata.loaded.map && geodata.loaded.filters === false){
	    		geodata.loaded.filters = 'pending';
	    		geodata.functions.getFilters().then((r)=>{
	    			geodata.utils.log('success');
	    			geodata.utils.log(r);
	    			$filters        = $(geodata.selectors.filters);
	    			$filtersToggler = $('.geodata__map__filters__toggler');
				    if ($filters.length) {
				    	if (typeof FontAwesome == 'undefined')
				    		$filtersToggler.html('<svg fill="currentColor" viewBox="0 0 80 90" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="m 0,0 30,45 0,30 10,15 0,-45 30,-45 Z"></path></svg>');

				    	$filtersToggler.bind('click', function(){
				    		$filters.toggleClass('active');
				    	});

		    			geodata.filters = $filters.find(geodata.selectors.filter).map((i,e)=>{return geodata.utils.filterKey(e.name)}).toArray().reduce((a,v)=>({...a,[v]:''}),{})
		    			if (geodata.filters.country === undefined) 
				    		geodata.filters.country = '';
		    			if (geodata.filters.city === undefined) 
				    		geodata.filters.city = '';
				    	
				    	$filters.on('change', '[name="geodata_filter_country"]', function(e) {
				    		$filters.find('[name="geodata_filter_city"]').val('');
				    	});
				    	$filters.on('change keyup', geodata.selectors.filter, function(e) {
				    		geodata.functions.applyFilters();
				    	});
				    }
	    			
	    			geodata.utils.log('filters init done');
	    			geodata.loaded.filters = true;
	    		}).catch((r)=>{
	    			geodata.utils.log(r);
	    			geodata.loaded.filters = 'failed';
	    		});
	    	} else if (geodata.loaded.filters == 'failed'){
				clearInterval(loop_filters);
	    	}
	    },delay_check);

	    // MODULE
	    let loop_module = setInterval(function(){
	    	geodata.utils.log('checkin module loaded',Object.values(geodata.loaded).every((e)=>{return e !== false && e != 'pending'}));
	    	geodata.utils.logtable(geodata.loaded);
	    	if (Object.values(geodata.loaded).every((e)=>{return e !== false && e != 'pending'})) {
	    		clearInterval(loop_module);
	    		if ($filters) 
	    			geodata.functions.applyFilters()
	    		else
	    			geodata.functions.fitBounds()
	    		geodata.utils.log('module init done');
    			resolve()
	    	}
	    },delay_check); 
	});
};
geodata.functions.initMap = function(){
	return new Promise(function(resolve,reject){
		geodata.utils.log('Please override this function (initMap) in map\'s provider own js file.');
		resolve();
	});
};
geodata.functions.addMarkers = function(locations=[],doUpdateLayers=false,doFitBounds=false){
	return new Promise(function(resolve,reject){
		geodata.utils.log('Please override this function (addMarkers) in map\'s provider own js file.');
		resolve();
	});
};
geodata.functions.addMarker = function(){
	return new Promise(function(resolve,reject){
		geodata.utils.log('Please override this function (addMarker) in map\'s provider own js file.');
		resolve();
	});
};
geodata.functions.fitBounds = function(){
	return new Promise(function(resolve,reject){
		geodata.utils.log('Please override this function (fitBounds) in map\'s provider own js file.');
		resolve();
	});
};
geodata.functions.updateLayers = function(){
	return new Promise(function(resolve,reject){
		geodata.utils.log('Please override this function (updateLayers) in map\'s provider own js file.');
		resolve();
	});
};
geodata.functions.getFilters = function(){
	return new Promise(function(resolve,reject){
	    geodata.utils.log('functions.getFilters start');
	    geodata.ajax.getFilters().then((r)=>{
	    	if(r.status === 'success' && r.html){
	    		$(geodata.selectors.filters).html(r.html);
	    	}
	    	resolve('functions.getFilters done');
	    }).catch(err=>{
	    	reject(err)
	    });
	});
}
geodata.functions.getLocations = function(){
	return new Promise(function(resolve,reject){
	    geodata.utils.log('functions.getLocations start');
	    let arrPromises = [];
	    let offset = 0;
	    while(offset < geodata.nbItems){
		    arrPromises.push(geodata.ajax.getLocations(offset,geodata.nbItemsPerRequest).then((r)=>{
		    	if (r.status !== 'success')
		    		throw new Error(r.msg || 'failed to retrieve locations');
		    	let items = r.items || [];
		    	// append list items (each item comes with its own html), unless the list module already rendered them
		    	let $wrapper = $(geodata.selectors.list).find(geodata.selectors.listWrapper).first();
		    	if ($wrapper.length) {
		    		if (items.length && $wrapper.hasClass('empty'))
		    			$wrapper.empty().removeClass('empty');
		    		for (let item of items) {
		    			if (item.html && !$wrapper.find('[data-id="'+item.id+'"]').length)
		    				$wrapper.append(item.html);
		    		}
		    	}
				// append markers to map
				geodata.locations = geodata.locations.concat(items);
				geodata.functions.addMarkers(items,true,false);
				return true;
		    }).catch(err=>{
		    	reject(err)
		    }));
		    offset = offset+geodata.nbItemsPerRequest;
	    }


	    Promise.all(arrPromises).then((r)=>{
	    	resolve('functions.getLocations done');
	    })
	});
};
geodata.functions.getPopupHTML = function(obj){
	return `
		<div class="geodata__map__popup ">
			<div class="geodata__map__popup__title geodata__map__list__item__title"> ${obj.title} </div>
        	${obj.category.title && geodata.markers.categories.length>1 ? '<p class="opa-4 ft-l m-top-0">'+obj.category.title.toUpperCase()+'</p>':''}
        	${Array.isArray(obj.category) && geodata.markers.categories.length>1 ? '<p class="opa-4 ft-l m-top-0">'+(obj.category.map(function(c){return c.title})).join(', ').toUpperCase()+'</p>':''}
			${obj.picture ? `<div class="geodata__map__popup__picture"><img src="${obj.picture.path}" alt="${obj.title}" /></div>` :''}
			<div class="geodata__map__popup__infos geodata__map__list__item__text">
				${obj.address ?'<div class="geodata__map__popup__infos__line "><i class="fa fa-map-marker-alt"></i> <span itemprop="address" itemscope itemtype="http://schema.org/PostalAddress">'+obj.address+'</span></div>':''}
				${obj.phone	?'<div class="geodata__map__popup__infos__line"><i class="fa fa-phone"></i> <a href="tel:'+obj.phone+'">'+obj.phone+'</a></div>':''}
				${obj.fax		?'<div class="geodata__map__popup__infos__line"><i class="fa fa-fax"></i> '+obj.fax+'</div>':''}
				${obj.email	?'<div class="geodata__map__popup__infos__line"><i class="fa fa-envelope"></i> <a href="mailto:'+obj.email+'">'+obj.email+'</a></div>':''}
				${obj.website	?'<div class="geodata__map__popup__infos__line"><i class="fa fa-globe"></i> <a href="'+obj.website+'" target="_blank">'+obj.website+'</a></div>':''}
			</div>
			${obj.url	? `
				<div class="geodata__map__popup__actions geodata__map__list__item__link">
					<a title="${obj.title}" href="${obj.url}"></a>
				</div>
			`:''}
		</div>
	`;
};
geodata.functions.selectMapItem = function(itemID){
	$list.removeClass('has-selected');
	$list.find(geodata.selectors.listItem).removeClass('selected');
	if (itemID) {
		let $item = $list.find('[data-id="'+itemID+'"]').filter(geodata.selectors.listItem);
		if (!$item.length)
			return;
		$list.addClass('has-selected');
		$item.addClass('selected').get(0).scrollIntoView({behavior: "smooth", block: 'center', inline: "nearest"});
	}
};
geodata.functions.matchFilters = function(item){
	for (var f in geodata.filters) {
		let value = geodata.filters[f];
		if (value === '' || value === null || (Array.isArray(value) && value.length === 0))
			continue;

		let itemValue = item['filter_'+f];
		if ('undefined' === typeof itemValue || itemValue === null)
			return false;

		if (f == 'search') {
			if (itemValue.search(new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),'i')) == -1)
				return false;
			continue;
		}

		// Item values can be a comma separated list (categories for example)
		let itemValues = String(itemValue).split(',');
		let values = (Array.isArray(value) ? value : [value]).map(v => geodata.utils.normalize(String(v)));
		if (!values.some(v => itemValues.includes(v)))
			return false;
	}
	return true;
};
geodata.functions.applyFilters = function(){
	geodata.utils.log('geodata.functions.applyFilters');
	$filters.find(geodata.selectors.filter).each(function(){
		geodata.filters[geodata.utils.filterKey(this.name)] = $(this).val() ?? '';
	});
	if (geodata.filters['country'] !== undefined && geodata.filters['country'] == '')
		geodata.filters['city'] = '';
	geodata.utils.log(geodata.filters);

	geodata.markers.current = geodata.markers.all.filter(item => geodata.functions.matchFilters(item));
	geodata.markersInList.current = geodata.markersInList.all.filter(item => geodata.functions.matchFilters(item));

	geodata.markersInList.all.forEach(item=>{
		let $item = $('[data-id="'+item.id+'"]').filter(geodata.selectors.listItem);
		$item.toggleClass('hidden', -1 === geodata.markersInList.current.indexOf(item));
	});

	geodata.callbacks.applyFilters();
};

geodata.callbacks.applyFilters = function(){
	return new Promise(function(resolve,reject){
		geodata.utils.log('Please override this function (applyFilters) in map\'s provider own js file.');
		resolve()
	});
}

geodata.ajax.getFilters = function(){
	geodata.utils.log('ajax.getFilters start');
	return new Promise(function(resolve,reject){
		var request = new FormData();

		request.append('TL_AJAX', 1);
	    request.append('REQUEST_TOKEN', rt);
	    request.append('module', mapModuleId);
	    request.append('action', 'getFilters');
        for(var filter in geodata.filters)
        	request.append(filter, geodata.filters[filter]);

		fetch(window.location,{
			method: 'POST',
			mode: 'same-origin',
			cache: 'no-cache',
			body: request
		})
    	.then((response) => response.json())
		.then((json) => {
			geodata.utils.log('ajax.getFilters done');
			if (json) 
		  		resolve(json);
		  	else
		  		reject(new Error('failed to retrieve filters'))
		})
		.catch((error) => {
		    reject(error);
		});
	});
};
geodata.ajax.getLocations = function(offset = 0, limit = 0){
	geodata.utils.log('ajax.getLocations start');
	return new Promise(function(resolve,reject){
    	var request = new FormData();

    	request.append('TL_AJAX', 1);
        request.append('REQUEST_TOKEN', rt);
        request.append('module', mapModuleId);
        request.append('offset', offset);
        request.append('limit', limit);
        request.append('action', 'getLocationsItems');

    	fetch(window.location,{
    		method: 'POST',
    		mode: 'same-origin',
    		cache: 'no-cache',
    		body: request
    	})
    	.then((response) => response.json())
    	.then((json) => {
			geodata.utils.log('ajax.getLocations done',json);
	  		if (json) 
	  	  		resolve(json);
	  	  	else
	  	  		reject(new Error('failed to retrieve locations'))
    	})
    	.catch((error) => {
    	    reject(error);
    	});
	});
};

geodata.ajax.getLocationsList = function(){
	return new Promise(function(resolve,reject){
		var request = new FormData();

		request.append('TL_AJAX', 1);
	    request.append('REQUEST_TOKEN', rt);
	    request.append('module', mapModuleId);
	    request.append('action', 'getLocationsList');

		fetch(window.location,{
			method: 'POST',
			mode: 'same-origin',
			cache: 'no-cache',
			body: request
		})
		.then((response) => response.json())
		.then((json) => {
		  resolve(json);
		})
		.catch((error) => {
		    reject(error);
		});
	});
};

geodata.utils.normalize = function(str = ''){return str.toLowerCase().replace(/ |\.|\'/g,'_'); }
geodata.utils.filterKey = function(name = ''){return name.replace(/^geodata_filter_/,'').replace(/\[\]$/,''); }
geodata.utils.log = function(log = ''){
	if (geodata.debug === true)
		console.log(log);
}
geodata.utils.logtable = function(log = []){
	if (geodata.debug === true)
		console.table(log);
}