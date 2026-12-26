<?php
/**
 * Plugin Name: Se Ligue — Exportador geral de contatos
 * Description: Exporta tabelas de dados para o novo Se Ligue. Não modifica os cadastros de origem.
 * Version: 1.1.0
 */
if (!defined('ABSPATH')) exit;
function slgx_sensitive($value) {
    return preg_match('/(?:^|_)(?:users?|usermeta|options|sitemeta|sessions?|passwords?|passwd|senha|tokens?|secrets?|credentials?|api_key|access_key)(?:_|$)/i', $value);
}
function slgx_tables() {
    global $wpdb;
    $all = $wpdb->get_col($wpdb->prepare('SHOW TABLES LIKE %s', $wpdb->esc_like($wpdb->prefix) . '%'));
    $result = array();
    foreach ($all as $table) {
        if (preg_match('/^[a-zA-Z0-9_]{1,120}$/', $table) && !slgx_sensitive($table)) {
            $pk = $wpdb->get_results("SHOW KEYS FROM `$table` WHERE Key_name = 'PRIMARY'", ARRAY_A);
            if ($pk) {
                usort($pk, function($a,$b) { return (int)$a['Seq_in_index'] <=> (int)$b['Seq_in_index']; });
                $result[$table] = array_column($pk, 'Column_name');
            }
        }
    }
    return $result;
}
add_action('admin_menu', function() {
    add_management_page('Exportar dados gerais Se Ligue', 'Exportar dados gerais Se Ligue', 'manage_options', 'slgx', 'slgx_page');
});
function slgx_page() {
    if (!current_user_can('manage_options')) return;
    $tables = slgx_tables();
    echo '<div class="wrap"><h1>Exportar dados gerais para o Se Ligue</h1><p>Selecione as tabelas com cadastros: EJA, FEJEF, convidados, formaturas e outros projetos. O arquivo será importado em Contatos Gerais; os dados completos ficam no arquivo de origem.</p><p>Contas, opções, sessões e campos de credenciais não são exportados. Somente tabelas com chave primária são listadas, para permitir reimportação sem duplicar.</p><p>A exportação completa gera um ZIP único, dividido automaticamente em lotes. Cada lote tem até 1.000 registros ou aproximadamente 4 MB. O novo Se Ligue importa os lotes com progresso e retomada. Limite do pacote: 500 mil registros, 500 lotes e 1 GB descompactado; o ZIP pode ter até 200 MB.</p><form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
    wp_nonce_field('slgx_export');
    echo '<input type="hidden" name="action" value="slgx_export"><p><button type="button" class="button" onclick="document.querySelectorAll(\'input[name=&quot;tables[]&quot;]\').forEach(function(i){i.checked=true})">Selecionar todas</button> <button type="button" class="button" onclick="document.querySelectorAll(\'input[name=&quot;tables[]&quot;]\').forEach(function(i){i.checked=false})">Limpar seleção</button></p>';
    foreach ($tables as $table => $pk) {
        echo '<p><label><input type="checkbox" name="tables[]" value="' . esc_attr($table) . '"> ' . esc_html($table) . '</label></p>';
    }
    submit_button('Exportar selecionadas em um ZIP');
    echo '</form></div>';
}
function slgx_remove_temp($dir) {
    if (!$dir || !is_dir($dir)) return;
    foreach (glob($dir . '/*') as $path) if (is_file($path)) unlink($path);
    rmdir($dir);
}
function slgx_build_package($selected, $allowed, $installation, $dir) {
    global $wpdb;
    if (!class_exists('ZipArchive')) throw new Exception('Ative a extensão PHP ZipArchive na hospedagem para gerar o pacote completo.');
    $zip = new ZipArchive();
    $zip_path = $dir . '/exportacao.zip';
    if ($zip->open($zip_path, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) throw new Exception('Não foi possível criar o ZIP temporário.');
    $package_id=wp_generate_uuid4();
    $source=array('installation_id'=>$installation,'site_url'=>home_url('/'),'plugin_version'=>'slgx-1.1.0');
    $manifest=array('format'=>'se-ligue.wordpress-package','version'=>1,'package_id'=>$package_id,'source'=>$source,'exported_at'=>gmdate('c'),'parts'=>array(),'tables'=>array(),'total_rows'=>0,'total_bytes'=>0);
    $rows=array(); $size=0; $part_table='';
    $flush=function() use (&$rows,&$size,&$part_table,&$manifest,$source,$package_id,$dir,$zip) {
        if (!$rows) return;
        $index=count($manifest['parts'])+1;
        if ($index>500) throw new Exception('O pacote excedeu 500 lotes. Divida a seleção em dois pacotes.');
        $file=sprintf('lote-%05d.json',$index);
        $data=array('format'=>'se-ligue.wordpress-export','version'=>1,'mode'=>'contacts_only','export_id'=>$package_id.'-part-'.sprintf('%05d',$index),'source'=>$source,
            'tables'=>array(array('name'=>$part_table,'entity'=>'legacy','rows'=>$rows)));
        $bytes=wp_json_encode($data,JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($bytes===false) throw new Exception('Falha ao codificar um lote. Nenhum pacote parcial será entregue.');
        $path=$dir.'/'.$file;
        if (file_put_contents($path,$bytes)!==strlen($bytes)) throw new Exception('Sem espaço para concluir a exportação.');
        chmod($path,0600);
        if (!$zip->addFile($path,$file)) throw new Exception('Falha ao adicionar lote ao ZIP.');
        $manifest['parts'][]=array('file'=>$file,'sha256'=>hash('sha256',$bytes),'bytes'=>strlen($bytes),'rows'=>count($rows));
        $manifest['total_rows']+=count($rows); $manifest['total_bytes']+=strlen($bytes);
        if ($manifest['total_rows']>500000 || $manifest['total_bytes']>1024*1024*1024) throw new Exception('Pacote acima de 500 mil registros ou 1 GB. Divida a seleção em dois pacotes.');
        $rows=array();$size=0;
    };
    try {
        foreach ($selected as $table) {
            $pk=$allowed[$table]; $columns=implode(',',array_map(function($key){return '`'.str_replace('`','``',$key).'`';},$pk));
            $cursor=null; $table_rows=0; $part_table=$table;
            do {
                $where='';
                if ($cursor!==null) $where=' WHERE ('.$columns.') > ('.implode(',',array_fill(0,count($pk),'%s')).')';
                $sql="SELECT * FROM `$table`".$where." ORDER BY $columns LIMIT 100";
                if ($cursor!==null) $sql=$wpdb->prepare($sql,...$cursor);
                $page=$wpdb->get_results($sql,ARRAY_A);
                if ($wpdb->last_error || !is_array($page)) throw new Exception('Falha ao consultar '.$table.'. Nenhum pacote parcial será entregue.');
                foreach ($page as $raw) {
                    $identity=array();foreach($pk as $key)$identity[]=$raw[$key];
                    $cursor=$identity;
                    $id=count($identity)===1?(string)$identity[0]:hash('sha256',wp_json_encode($identity));
                    if ($id==='' || strlen($id)>120) throw new Exception('ID não suportado em '.$table.'. Revise a chave primária.');
                    foreach(array_keys($raw) as $key)if(slgx_sensitive($key))unset($raw[$key]);
                    $row=array('id'=>$id,'data'=>$raw,'raw'=>$raw);
                    $encoded=wp_json_encode($row,JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
                    if ($encoded===false || strlen($encoded)>512000) throw new Exception('Registro inválido ou acima de 500 KB em '.$table.'. Nenhum pacote parcial será entregue.');
                    if ($rows && ($size+strlen($encoded)>4*1024*1024 || count($rows)>=1000)) $flush();
                    $rows[]=$row;$size+=strlen($encoded)+1;$table_rows++;
                }
            } while(count($page)===100);
            $flush();
            $manifest['tables'][]=array('name'=>$table,'rows'=>$table_rows);
        }
        if (!$manifest['total_rows']) throw new Exception('As tabelas selecionadas não contêm registros.');
        $manifest_bytes=wp_json_encode($manifest,JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (!$manifest_bytes || !$zip->addFromString('manifest.json',$manifest_bytes)) throw new Exception('Não foi possível concluir o manifesto.');
        if (!$zip->close()) throw new Exception('Não foi possível finalizar o ZIP.');
        if (filesize($zip_path)>200*1024*1024) throw new Exception('ZIP acima de 200 MB. Divida a seleção em dois pacotes.');
        return $zip_path;
    } catch (Throwable $e) { try { $zip->close(); } catch (Throwable $ignored) {} throw $e; }
}
add_action('admin_post_slgx_export', function() {
    if (!current_user_can('manage_options')) wp_die('Acesso restrito.','',array('response'=>403));
    check_admin_referer('slgx_export');
    global $wpdb;
    $allowed=slgx_tables();
    $selected=isset($_POST['tables'])&&is_array($_POST['tables'])?array_unique(wp_unslash($_POST['tables'])):array();
    if (!$selected || count($selected)>500) wp_die('Selecione de 1 a 500 tabelas.');
    foreach($selected as $table)if(!is_string($table)||!isset($allowed[$table]))wp_die('Tabela não permitida.');
    $installation=get_option('df2026_node_installation_id');
    if (!$installation) { add_option('df2026_node_installation_id',wp_generate_uuid4(),'',false);$installation=get_option('df2026_node_installation_id'); }
    $dir=rtrim(get_temp_dir(),'/\\').'/seligue-export-'.wp_generate_uuid4();
    if (!mkdir($dir,0700)) wp_die('Não foi possível criar a pasta temporária.');
    register_shutdown_function(function()use($dir){slgx_remove_temp($dir);});
    if (function_exists('set_time_limit')) @set_time_limit(1800);
    $wpdb->query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    if ($wpdb->query('START TRANSACTION WITH CONSISTENT SNAPSHOT')===false) { slgx_remove_temp($dir);wp_die('Não foi possível iniciar a leitura consistente.'); }
    try {
        $path=slgx_build_package($selected,$allowed,$installation,$dir);
        $wpdb->query('COMMIT');
        nocache_headers();
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="se-ligue-contatos-completos-'.gmdate('Ymd-His').'.zip"');
        header('Content-Length: '.filesize($path));
        header('X-Content-Type-Options: nosniff');
        readfile($path);slgx_remove_temp($dir);exit;
    } catch(Throwable $e) {
        $wpdb->query('ROLLBACK');slgx_remove_temp($dir);wp_die(esc_html($e->getMessage()));
    }
});
