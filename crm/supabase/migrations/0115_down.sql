drop trigger if exists quote_lines_guard_t on quote_lines;
drop trigger if exists quotes_freeze_guard_t on quotes;
drop trigger if exists invoices_freeze_guard_t on invoices;
drop function if exists quote_lines_guard();
drop function if exists quotes_freeze_guard();
drop function if exists invoices_freeze_guard();
