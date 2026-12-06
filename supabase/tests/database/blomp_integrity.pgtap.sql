begin;
select plan(4);
select has_table('public','memory_storage_objects','memory object metadata table exists');
select has_column('public','memory_storage_objects','checksum_sha256','SHA-256 checksum metadata exists');
select has_table('public','memory_storage_accounts','storage account metadata exists');
select has_column('public','memory_storage_accounts','roundtrip_verified_at','round-trip verification timestamp exists');
select * from finish();
rollback;
