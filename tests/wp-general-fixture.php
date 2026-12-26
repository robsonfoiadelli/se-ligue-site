<?php
// Synthetic WordPress API harness. Never connects to WordPress or a real database.
define('ABSPATH', __DIR__);
$actions = array();
function add_action($key, $callback) { global $actions; $actions[$key]=$callback; }
function current_user_can($v) { return true; }
function check_admin_referer($v) { return true; }
function wp_unslash($v) { return $v; }
function get_temp_dir() { return sys_get_temp_dir(); }
function get_option($key) { return 'wordpress-fixture-0001'; }
function wp_generate_uuid4() { return 'export-fixture-0001'; }
function home_url($v) { return 'https://example.invalid/'; }
function wp_json_encode($v, $flags=0) { return json_encode($v,$flags); }
function nocache_headers() {}
function esc_html($v) { return htmlspecialchars($v); }
function wp_die($message) { fwrite(STDERR, $message); exit(2); }
const ARRAY_A = 'ARRAY_A';
class WpFixture {
    public $prefix='wp_'; public $last_error='';
    function esc_like($s) { return $s; }
    function prepare($s,$v) { return str_replace(array('%s','%d'), array("'$v'",(string)$v), $s); }
    function get_col($q) { return array('wp_eja','wp_outra','wp_users','wp_options','wp_token_store'); }
    function get_results($q, $format) {
        if (strpos($q,'SHOW KEYS')===0) return array(array('Column_name'=>'ID','Seq_in_index'=>1));
        $last=-1;if(preg_match("/> \('([0-9]+)'\)/",$q,$m))$last=(int)$m[1];
        $limit=100;if(preg_match('/LIMIT ([0-9]+)/',$q,$n))$limit=(int)$n[1];
        $out=array();for($i=$last+1;$i<min(1101,$last+1+$limit);$i++)$out[]=array('ID'=>(string)$i,'nome'=>'Pessoa fictícia '.$i,'telefone'=>'11999991234','api_key'=>'secret-never-export','cct_created'=>'2026-01-02');
        return $out;
    }
    function query($q) {
        if (preg_match('/INSERT|UPDATE|DELETE|DROP|ALTER/i',$q)) throw new Exception('Data mutation detected');
        return 1;
    }
}
// Minimal STORE-only ZIP writer solely for this CLI test, when ext-zip is absent.
if(!class_exists('ZipArchive')) {
 class ZipArchive {
  const CREATE=1;const OVERWRITE=8;
  private $path;private $files=array();private $closed=false;
  function open($path,$flags){$this->path=$path;return true;}
  function addFile($path,$name){$this->files[$name]=array('path'=>$path);return true;}
  function addFromString($name,$bytes){$this->files[$name]=array('bytes'=>$bytes);return true;}
  function close(){
   if($this->closed)return true;$out='';$central='';$count=0;
   foreach($this->files as $name=>$item){
    $bytes=isset($item['path'])?file_get_contents($item['path']):$item['bytes'];$len=strlen($bytes);$n=strlen($name);$crc=crc32($bytes);$offset=strlen($out);
    $out.=pack('VvvvvvVVVvv',0x04034b50,20,0,0,0,0,$crc,$len,$len,$n,0).$name.$bytes;
    $central.=pack('VvvvvvvVVVvvvvvVV',0x02014b50,20,20,0,0,0,0,$crc,$len,$len,$n,0,0,0,0,0,$offset).$name;$count++;
   }
   $bytes=$out.$central.pack('VvvvvVVv',0x06054b50,0,0,$count,$count,strlen($central),strlen($out),0);
   file_put_contents($this->path,$bytes);$this->closed=true;return true;
  }
 }
}
$wpdb=new WpFixture();
require __DIR__ . '/../tools/wordpress/se-ligue-exportador-geral/se-ligue-exportador-geral.php';
$_POST['tables'] = array('wp_eja','wp_outra');
if (isset($argv[1]) && $argv[1]==='forbidden') $_POST['tables']=array('wp_users');
$actions['admin_post_slgx_export']();
