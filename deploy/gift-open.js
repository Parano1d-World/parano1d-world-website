(function () {
  var m = location.pathname.match(/^\/gift\/([a-z]{3,16})\/?$/), d = m ? m[1] : 'shield', f = location.hash.replace(/^#/, '');
  var q = f && f.length <= 1200 ? f + (/(^|&)d=/.test(f) ? '' : '&d=' + d) : '';
  location.replace(q ? '/#Claim?' + q : '/#Gift');
})();
