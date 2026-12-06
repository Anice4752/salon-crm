--
-- PostgreSQL database dump
--

\restrict 1di6gfhNJBuQamgoFR5e3imfzZGUTssglieP7qeNnajiWEkoeYpMcL5gQgkozeJ

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.stock_alerts DROP CONSTRAINT IF EXISTS stock_alerts_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.staff DROP CONSTRAINT IF EXISTS staff_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.staff_credentials DROP CONSTRAINT IF EXISTS staff_credentials_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.services DROP CONSTRAINT IF EXISTS services_category_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_sessions DROP CONSTRAINT IF EXISTS service_sessions_table_number_fkey;
ALTER TABLE IF EXISTS ONLY public.service_sessions DROP CONSTRAINT IF EXISTS service_sessions_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_sessions DROP CONSTRAINT IF EXISTS service_sessions_customer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_sessions DROP CONSTRAINT IF EXISTS service_sessions_appointment_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_history DROP CONSTRAINT IF EXISTS service_history_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_history DROP CONSTRAINT IF EXISTS service_history_session_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_history DROP CONSTRAINT IF EXISTS service_history_preset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_history DROP CONSTRAINT IF EXISTS service_history_order_detail_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_history DROP CONSTRAINT IF EXISTS service_history_customer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_chemical_usages DROP CONSTRAINT IF EXISTS service_chemical_usages_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_chemical_usages DROP CONSTRAINT IF EXISTS service_chemical_usages_preset_item_id_fkey;
ALTER TABLE IF EXISTS ONLY public.service_chemical_usages DROP CONSTRAINT IF EXISTS service_chemical_usages_history_id_fkey;
ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_customer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_supplier_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_order_details DROP CONSTRAINT IF EXISTS purchase_order_details_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_order_details DROP CONSTRAINT IF EXISTS purchase_order_details_po_id_fkey;
ALTER TABLE IF EXISTS ONLY public.products DROP CONSTRAINT IF EXISTS products_category_id_fkey;
ALTER TABLE IF EXISTS ONLY public.presets DROP CONSTRAINT IF EXISTS presets_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.presets DROP CONSTRAINT IF EXISTS presets_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.preset_items DROP CONSTRAINT IF EXISTS preset_items_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.preset_items DROP CONSTRAINT IF EXISTS preset_items_preset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_voided_by_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_session_id_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_paid_confirmed_by_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_customer_voucher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_customer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_promotions DROP CONSTRAINT IF EXISTS order_promotions_promo_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_promotions DROP CONSTRAINT IF EXISTS order_promotions_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_details DROP CONSTRAINT IF EXISTS order_details_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_details DROP CONSTRAINT IF EXISTS order_details_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_details DROP CONSTRAINT IF EXISTS order_details_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_details DROP CONSTRAINT IF EXISTS order_details_preset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_details DROP CONSTRAINT IF EXISTS order_details_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_session_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_preset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_po_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_history_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.service_sessions DROP CONSTRAINT IF EXISTS fk_session_order;
ALTER TABLE IF EXISTS ONLY public.customer_vouchers DROP CONSTRAINT IF EXISTS customer_vouchers_voucher_id_fkey;
ALTER TABLE IF EXISTS ONLY public.customer_vouchers DROP CONSTRAINT IF EXISTS customer_vouchers_customer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_staff_id_fkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_service_id_fkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_customer_id_fkey;
DROP TRIGGER IF EXISTS trg_inventory_logs_immutable ON public.inventory_logs;
DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
DROP INDEX IF EXISTS public.uq_open_session_per_table;
DROP INDEX IF EXISTS public.idx_svc_history_customer;
DROP INDEX IF EXISTS public.idx_sessions_table;
DROP INDEX IF EXISTS public.idx_sessions_status;
DROP INDEX IF EXISTS public.idx_products_stock;
DROP INDEX IF EXISTS public.idx_products_minstock;
DROP INDEX IF EXISTS public.idx_preset_items_preset;
DROP INDEX IF EXISTS public.idx_inv_logs_type;
DROP INDEX IF EXISTS public.idx_inv_logs_product;
DROP INDEX IF EXISTS public.idx_inv_logs_created;
DROP INDEX IF EXISTS public.idx_customers_phone;
DROP INDEX IF EXISTS public.idx_chem_usage_history;
DROP INDEX IF EXISTS public.idx_audit_staff;
DROP INDEX IF EXISTS public.idx_audit_action;
ALTER TABLE IF EXISTS ONLY public.vouchers DROP CONSTRAINT IF EXISTS vouchers_pkey;
ALTER TABLE IF EXISTS ONLY public.suppliers DROP CONSTRAINT IF EXISTS suppliers_pkey;
ALTER TABLE IF EXISTS ONLY public.stock_alerts DROP CONSTRAINT IF EXISTS stock_alerts_pkey;
ALTER TABLE IF EXISTS ONLY public.staff DROP CONSTRAINT IF EXISTS staff_pkey;
ALTER TABLE IF EXISTS ONLY public.staff DROP CONSTRAINT IF EXISTS staff_phone_key;
ALTER TABLE IF EXISTS ONLY public.staff_credentials DROP CONSTRAINT IF EXISTS staff_credentials_username_key;
ALTER TABLE IF EXISTS ONLY public.staff_credentials DROP CONSTRAINT IF EXISTS staff_credentials_staff_id_key;
ALTER TABLE IF EXISTS ONLY public.staff_credentials DROP CONSTRAINT IF EXISTS staff_credentials_pkey;
ALTER TABLE IF EXISTS ONLY public.services DROP CONSTRAINT IF EXISTS services_pkey;
ALTER TABLE IF EXISTS ONLY public.service_sessions DROP CONSTRAINT IF EXISTS service_sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.service_history DROP CONSTRAINT IF EXISTS service_history_pkey;
ALTER TABLE IF EXISTS ONLY public.service_chemical_usages DROP CONSTRAINT IF EXISTS service_chemical_usages_pkey;
ALTER TABLE IF EXISTS ONLY public.service_categories DROP CONSTRAINT IF EXISTS service_categories_pkey;
ALTER TABLE IF EXISTS ONLY public.service_categories DROP CONSTRAINT IF EXISTS service_categories_category_name_key;
ALTER TABLE IF EXISTS ONLY public.salon_tables DROP CONSTRAINT IF EXISTS salon_tables_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_pkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_po_number_key;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_pkey;
ALTER TABLE IF EXISTS ONLY public.purchase_order_details DROP CONSTRAINT IF EXISTS purchase_order_details_pkey;
ALTER TABLE IF EXISTS ONLY public.promotions DROP CONSTRAINT IF EXISTS promotions_pkey;
ALTER TABLE IF EXISTS ONLY public.products DROP CONSTRAINT IF EXISTS products_pkey;
ALTER TABLE IF EXISTS ONLY public.products DROP CONSTRAINT IF EXISTS products_barcode_key;
ALTER TABLE IF EXISTS ONLY public.product_categories DROP CONSTRAINT IF EXISTS product_categories_pkey;
ALTER TABLE IF EXISTS ONLY public.product_categories DROP CONSTRAINT IF EXISTS product_categories_category_name_key;
ALTER TABLE IF EXISTS ONLY public.presets DROP CONSTRAINT IF EXISTS presets_pkey;
ALTER TABLE IF EXISTS ONLY public.preset_items DROP CONSTRAINT IF EXISTS preset_items_pkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_pkey;
ALTER TABLE IF EXISTS ONLY public.order_promotions DROP CONSTRAINT IF EXISTS order_promotions_pkey;
ALTER TABLE IF EXISTS ONLY public.order_details DROP CONSTRAINT IF EXISTS order_details_pkey;
ALTER TABLE IF EXISTS ONLY public.inventory_logs DROP CONSTRAINT IF EXISTS inventory_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.customers DROP CONSTRAINT IF EXISTS customers_pkey;
ALTER TABLE IF EXISTS ONLY public.customers DROP CONSTRAINT IF EXISTS customers_phone_key;
ALTER TABLE IF EXISTS ONLY public.customer_vouchers DROP CONSTRAINT IF EXISTS customer_vouchers_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.appointments DROP CONSTRAINT IF EXISTS appointments_pkey;
ALTER TABLE IF EXISTS public.vouchers ALTER COLUMN voucher_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.suppliers ALTER COLUMN supplier_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.stock_alerts ALTER COLUMN alert_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.staff_credentials ALTER COLUMN credential_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.staff ALTER COLUMN staff_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.services ALTER COLUMN service_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.service_sessions ALTER COLUMN session_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.service_history ALTER COLUMN history_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.service_chemical_usages ALTER COLUMN usage_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.service_categories ALTER COLUMN category_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.refresh_tokens ALTER COLUMN token_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.purchase_orders ALTER COLUMN po_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.purchase_order_details ALTER COLUMN po_detail_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.promotions ALTER COLUMN promo_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.products ALTER COLUMN product_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.product_categories ALTER COLUMN category_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.presets ALTER COLUMN preset_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.preset_items ALTER COLUMN preset_item_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.orders ALTER COLUMN order_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.order_promotions ALTER COLUMN order_promo_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.order_details ALTER COLUMN order_detail_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.inventory_logs ALTER COLUMN log_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.customers ALTER COLUMN customer_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.customer_vouchers ALTER COLUMN customer_voucher_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.audit_logs ALTER COLUMN audit_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.appointments ALTER COLUMN appointment_id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.vouchers_voucher_id_seq;
DROP TABLE IF EXISTS public.vouchers;
DROP SEQUENCE IF EXISTS public.suppliers_supplier_id_seq;
DROP TABLE IF EXISTS public.suppliers;
DROP SEQUENCE IF EXISTS public.stock_alerts_alert_id_seq;
DROP TABLE IF EXISTS public.stock_alerts;
DROP SEQUENCE IF EXISTS public.staff_staff_id_seq;
DROP SEQUENCE IF EXISTS public.staff_credentials_credential_id_seq;
DROP TABLE IF EXISTS public.staff_credentials;
DROP TABLE IF EXISTS public.staff;
DROP SEQUENCE IF EXISTS public.services_service_id_seq;
DROP TABLE IF EXISTS public.services;
DROP SEQUENCE IF EXISTS public.service_sessions_session_id_seq;
DROP TABLE IF EXISTS public.service_sessions;
DROP SEQUENCE IF EXISTS public.service_history_history_id_seq;
DROP TABLE IF EXISTS public.service_history;
DROP SEQUENCE IF EXISTS public.service_chemical_usages_usage_id_seq;
DROP TABLE IF EXISTS public.service_chemical_usages;
DROP SEQUENCE IF EXISTS public.service_categories_category_id_seq;
DROP TABLE IF EXISTS public.service_categories;
DROP TABLE IF EXISTS public.salon_tables;
DROP TABLE IF EXISTS public.roles;
DROP SEQUENCE IF EXISTS public.refresh_tokens_token_id_seq;
DROP TABLE IF EXISTS public.refresh_tokens;
DROP SEQUENCE IF EXISTS public.purchase_orders_po_id_seq;
DROP TABLE IF EXISTS public.purchase_orders;
DROP SEQUENCE IF EXISTS public.purchase_order_details_po_detail_id_seq;
DROP TABLE IF EXISTS public.purchase_order_details;
DROP SEQUENCE IF EXISTS public.promotions_promo_id_seq;
DROP TABLE IF EXISTS public.promotions;
DROP SEQUENCE IF EXISTS public.products_product_id_seq;
DROP TABLE IF EXISTS public.products;
DROP SEQUENCE IF EXISTS public.product_categories_category_id_seq;
DROP TABLE IF EXISTS public.product_categories;
DROP SEQUENCE IF EXISTS public.presets_preset_id_seq;
DROP TABLE IF EXISTS public.presets;
DROP SEQUENCE IF EXISTS public.preset_items_preset_item_id_seq;
DROP TABLE IF EXISTS public.preset_items;
DROP SEQUENCE IF EXISTS public.orders_order_id_seq;
DROP TABLE IF EXISTS public.orders;
DROP SEQUENCE IF EXISTS public.order_promotions_order_promo_id_seq;
DROP TABLE IF EXISTS public.order_promotions;
DROP SEQUENCE IF EXISTS public.order_details_order_detail_id_seq;
DROP TABLE IF EXISTS public.order_details;
DROP SEQUENCE IF EXISTS public.inventory_logs_log_id_seq;
DROP TABLE IF EXISTS public.inventory_logs;
DROP SEQUENCE IF EXISTS public.customers_customer_id_seq;
DROP TABLE IF EXISTS public.customers;
DROP SEQUENCE IF EXISTS public.customer_vouchers_customer_voucher_id_seq;
DROP TABLE IF EXISTS public.customer_vouchers;
DROP SEQUENCE IF EXISTS public.audit_logs_audit_id_seq;
DROP TABLE IF EXISTS public.audit_logs;
DROP SEQUENCE IF EXISTS public.appointments_appointment_id_seq;
DROP TABLE IF EXISTS public.appointments;
DROP FUNCTION IF EXISTS public.forbid_mutation();
-- *not* dropping schema, since initdb creates it
--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

-- *not* creating schema, since initdb creates it


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS '';


--
-- Name: forbid_mutation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.forbid_mutation() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  RAISE EXCEPTION '% is immutable (append-only)', TG_TABLE_NAME;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    appointment_id integer NOT NULL,
    customer_id integer,
    service_id integer,
    staff_id integer,
    appointment_time timestamp without time zone NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying
);


--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.appointments_appointment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.appointments_appointment_id_seq OWNED BY public.appointments.appointment_id;


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    audit_id integer NOT NULL,
    staff_id integer,
    action character varying(100) NOT NULL,
    target_type character varying(50),
    target_id integer,
    old_value jsonb,
    new_value jsonb,
    ip_address character varying(45),
    acted_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: audit_logs_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_audit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_audit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_audit_id_seq OWNED BY public.audit_logs.audit_id;


--
-- Name: customer_vouchers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customer_vouchers (
    customer_voucher_id integer NOT NULL,
    customer_id integer,
    voucher_id integer,
    option_selected character varying(5) NOT NULL,
    remaining_credit numeric(10,2) DEFAULT 0.00,
    remaining_treatments numeric(5,1) DEFAULT 0.0,
    purchased_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    expired_at timestamp without time zone NOT NULL,
    is_active boolean DEFAULT true,
    CONSTRAINT customer_vouchers_option_selected_check CHECK (((option_selected)::text = ANY ((ARRAY['A'::character varying, 'B'::character varying, 'C'::character varying])::text[]))),
    CONSTRAINT customer_vouchers_remaining_credit_check CHECK ((remaining_credit >= (0)::numeric)),
    CONSTRAINT customer_vouchers_remaining_treatments_check CHECK ((remaining_treatments >= (0)::numeric))
);


--
-- Name: customer_vouchers_customer_voucher_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.customer_vouchers_customer_voucher_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: customer_vouchers_customer_voucher_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.customer_vouchers_customer_voucher_id_seq OWNED BY public.customer_vouchers.customer_voucher_id;


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    customer_id integer NOT NULL,
    customer_name character varying(100) NOT NULL,
    phone character varying(20) NOT NULL,
    dob date,
    password_hash character varying(255),
    allergies text,
    address text,
    notes text,
    pdpa_consent_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: customers_customer_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.customers_customer_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: customers_customer_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.customers_customer_id_seq OWNED BY public.customers.customer_id;


--
-- Name: inventory_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_logs (
    log_id integer NOT NULL,
    product_id integer,
    transaction_type character varying(20) NOT NULL,
    quantity numeric(10,2) NOT NULL,
    stock_after numeric(10,2),
    order_id integer,
    history_id integer,
    po_id integer,
    preset_id integer,
    session_id integer,
    note text,
    created_by integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: inventory_logs_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.inventory_logs_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inventory_logs_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.inventory_logs_log_id_seq OWNED BY public.inventory_logs.log_id;


--
-- Name: order_details; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_details (
    order_detail_id integer NOT NULL,
    order_id integer,
    item_type character varying(20) NOT NULL,
    service_id integer,
    product_id integer,
    preset_id integer,
    quantity integer DEFAULT 1,
    unit_price numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    staff_id integer
);


--
-- Name: order_details_order_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_details_order_detail_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_details_order_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_details_order_detail_id_seq OWNED BY public.order_details.order_detail_id;


--
-- Name: order_promotions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_promotions (
    order_promo_id integer NOT NULL,
    order_id integer,
    promo_id integer,
    discount_amount numeric(10,2) NOT NULL
);


--
-- Name: order_promotions_order_promo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_promotions_order_promo_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_promotions_order_promo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_promotions_order_promo_id_seq OWNED BY public.order_promotions.order_promo_id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    order_id integer NOT NULL,
    customer_id integer,
    session_id integer,
    total_amount numeric(10,2) NOT NULL,
    discount_amount numeric(10,2) DEFAULT 0.00,
    net_amount numeric(10,2) NOT NULL,
    payment_method character varying(30),
    status character varying(20) DEFAULT 'PENDING'::character varying,
    voided_at timestamp without time zone,
    voided_by integer,
    void_reason text,
    customer_voucher_id integer,
    voucher_amount numeric(10,2) DEFAULT 0.00,
    voucher_treatments numeric(5,1) DEFAULT 0.0,
    paid_confirmed_by integer,
    order_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: orders_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_order_id_seq OWNED BY public.orders.order_id;


--
-- Name: preset_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preset_items (
    preset_item_id integer NOT NULL,
    preset_id integer,
    product_id integer,
    quantity_used numeric(10,2) NOT NULL,
    unit character varying(20) NOT NULL,
    CONSTRAINT preset_items_quantity_used_check CHECK ((quantity_used > (0)::numeric))
);


--
-- Name: preset_items_preset_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.preset_items_preset_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: preset_items_preset_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.preset_items_preset_item_id_seq OWNED BY public.preset_items.preset_item_id;


--
-- Name: presets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.presets (
    preset_id integer NOT NULL,
    preset_name character varying(100) NOT NULL,
    service_id integer,
    description text,
    is_active boolean DEFAULT true,
    created_by integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: presets_preset_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.presets_preset_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: presets_preset_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.presets_preset_id_seq OWNED BY public.presets.preset_id;


--
-- Name: product_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_categories (
    category_id integer NOT NULL,
    category_name character varying(50) NOT NULL
);


--
-- Name: product_categories_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_categories_category_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: product_categories_category_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_categories_category_id_seq OWNED BY public.product_categories.category_id;


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    product_id integer NOT NULL,
    barcode character varying(50),
    product_name character varying(100) NOT NULL,
    category_id integer,
    unit character varying(20) NOT NULL,
    pack_unit character varying(20),
    pack_size integer DEFAULT 1,
    price numeric(10,2) NOT NULL,
    cost_price numeric(10,2),
    current_stock numeric(10,2) DEFAULT 0,
    min_stock_level numeric(10,2) DEFAULT 0,
    CONSTRAINT products_current_stock_check CHECK ((current_stock >= (0)::numeric))
);


--
-- Name: products_product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.products_product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: products_product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.products_product_id_seq OWNED BY public.products.product_id;


--
-- Name: promotions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.promotions (
    promo_id integer NOT NULL,
    promo_name character varying(100) NOT NULL,
    discount_type character varying(20) NOT NULL,
    discount_value numeric(10,2) NOT NULL,
    min_spend numeric(10,2) DEFAULT 0.00,
    start_date timestamp without time zone NOT NULL,
    end_date timestamp without time zone NOT NULL,
    CONSTRAINT promotions_discount_type_check CHECK (((discount_type)::text = ANY ((ARRAY['PERCENT'::character varying, 'FIXED'::character varying])::text[])))
);


--
-- Name: promotions_promo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.promotions_promo_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: promotions_promo_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.promotions_promo_id_seq OWNED BY public.promotions.promo_id;


--
-- Name: purchase_order_details; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_order_details (
    po_detail_id integer NOT NULL,
    po_id integer,
    product_id integer,
    unit_type character varying(10) DEFAULT 'BASE'::character varying,
    quantity_ordered integer NOT NULL,
    unit_cost numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL
);


--
-- Name: purchase_order_details_po_detail_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.purchase_order_details_po_detail_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: purchase_order_details_po_detail_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.purchase_order_details_po_detail_id_seq OWNED BY public.purchase_order_details.po_detail_id;


--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_orders (
    po_id integer NOT NULL,
    po_number character varying(50) NOT NULL,
    supplier_id integer,
    total_cost numeric(10,2) DEFAULT 0.00,
    status character varying(20) DEFAULT 'ORDERED'::character varying,
    created_by integer,
    ordered_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    received_date timestamp without time zone
);


--
-- Name: purchase_orders_po_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.purchase_orders_po_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: purchase_orders_po_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.purchase_orders_po_id_seq OWNED BY public.purchase_orders.po_id;


--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refresh_tokens (
    token_id integer NOT NULL,
    token_hash character varying(128) NOT NULL,
    staff_id integer,
    customer_id integer,
    expires_at timestamp without time zone NOT NULL,
    revoked_at timestamp without time zone
);


--
-- Name: refresh_tokens_token_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.refresh_tokens_token_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_token_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.refresh_tokens_token_id_seq OWNED BY public.refresh_tokens.token_id;


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    role_id integer NOT NULL,
    role_name character varying(50) NOT NULL
);


--
-- Name: salon_tables; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.salon_tables (
    table_number character varying(20) NOT NULL,
    is_reserved boolean DEFAULT false,
    reserved_note text,
    is_active boolean DEFAULT true
);


--
-- Name: service_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_categories (
    category_id integer NOT NULL,
    category_name character varying(50) NOT NULL
);


--
-- Name: service_categories_category_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.service_categories_category_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: service_categories_category_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.service_categories_category_id_seq OWNED BY public.service_categories.category_id;


--
-- Name: service_chemical_usages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_chemical_usages (
    usage_id integer NOT NULL,
    history_id integer,
    product_id integer,
    preset_item_id integer,
    quantity_used numeric(10,2) NOT NULL,
    unit character varying(20) NOT NULL
);


--
-- Name: service_chemical_usages_usage_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.service_chemical_usages_usage_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: service_chemical_usages_usage_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.service_chemical_usages_usage_id_seq OWNED BY public.service_chemical_usages.usage_id;


--
-- Name: service_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_history (
    history_id integer NOT NULL,
    customer_id integer,
    order_detail_id integer,
    staff_id integer,
    preset_id integer,
    session_id integer,
    formula_notes text NOT NULL,
    hair_condition text,
    before_photo_url character varying(255),
    after_photo_url character varying(255),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: service_history_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.service_history_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: service_history_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.service_history_history_id_seq OWNED BY public.service_history.history_id;


--
-- Name: service_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_sessions (
    session_id integer NOT NULL,
    table_number character varying(20) NOT NULL,
    customer_id integer,
    staff_id integer,
    order_id integer,
    appointment_id integer,
    status character varying(20) DEFAULT 'OPEN'::character varying,
    opened_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    closed_at timestamp without time zone
);


--
-- Name: service_sessions_session_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.service_sessions_session_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: service_sessions_session_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.service_sessions_session_id_seq OWNED BY public.service_sessions.session_id;


--
-- Name: services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.services (
    service_id integer NOT NULL,
    service_name character varying(100) NOT NULL,
    category_id integer,
    price numeric(10,2) NOT NULL,
    duration_minutes integer DEFAULT 60
);


--
-- Name: services_service_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.services_service_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: services_service_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.services_service_id_seq OWNED BY public.services.service_id;


--
-- Name: staff; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff (
    staff_id integer NOT NULL,
    staff_name character varying(100) NOT NULL,
    phone character varying(20),
    role_id integer,
    is_active boolean DEFAULT true,
    line_user_id character varying(64)
);


--
-- Name: staff_credentials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.staff_credentials (
    credential_id integer NOT NULL,
    staff_id integer,
    username character varying(50) NOT NULL,
    password_hash character varying(255) NOT NULL,
    last_login timestamp without time zone,
    is_locked boolean DEFAULT false,
    failed_attempts integer DEFAULT 0
);


--
-- Name: staff_credentials_credential_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.staff_credentials_credential_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: staff_credentials_credential_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.staff_credentials_credential_id_seq OWNED BY public.staff_credentials.credential_id;


--
-- Name: staff_staff_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.staff_staff_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: staff_staff_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.staff_staff_id_seq OWNED BY public.staff.staff_id;


--
-- Name: stock_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.stock_alerts (
    alert_id integer NOT NULL,
    product_id integer,
    level character varying(10) NOT NULL,
    stock_at numeric(10,2) NOT NULL,
    threshold numeric(10,2) NOT NULL,
    is_read boolean DEFAULT false,
    line_sent boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: stock_alerts_alert_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.stock_alerts_alert_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: stock_alerts_alert_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.stock_alerts_alert_id_seq OWNED BY public.stock_alerts.alert_id;


--
-- Name: suppliers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.suppliers (
    supplier_id integer NOT NULL,
    supplier_name character varying(100) NOT NULL,
    contact_name character varying(100),
    phone character varying(20),
    address text
);


--
-- Name: suppliers_supplier_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.suppliers_supplier_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: suppliers_supplier_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.suppliers_supplier_id_seq OWNED BY public.suppliers.supplier_id;


--
-- Name: vouchers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vouchers (
    voucher_id integer NOT NULL,
    voucher_name character varying(100) NOT NULL,
    price numeric(10,2) NOT NULL,
    opt_a_credit numeric(10,2) NOT NULL,
    opt_b_product_credit numeric(10,2) NOT NULL,
    opt_b_total_value numeric(10,2) NOT NULL,
    opt_c_treatments numeric(5,1) NOT NULL,
    validity_years integer NOT NULL
);


--
-- Name: vouchers_voucher_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vouchers_voucher_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vouchers_voucher_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vouchers_voucher_id_seq OWNED BY public.vouchers.voucher_id;


--
-- Name: appointments appointment_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments ALTER COLUMN appointment_id SET DEFAULT nextval('public.appointments_appointment_id_seq'::regclass);


--
-- Name: audit_logs audit_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN audit_id SET DEFAULT nextval('public.audit_logs_audit_id_seq'::regclass);


--
-- Name: customer_vouchers customer_voucher_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_vouchers ALTER COLUMN customer_voucher_id SET DEFAULT nextval('public.customer_vouchers_customer_voucher_id_seq'::regclass);


--
-- Name: customers customer_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers ALTER COLUMN customer_id SET DEFAULT nextval('public.customers_customer_id_seq'::regclass);


--
-- Name: inventory_logs log_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs ALTER COLUMN log_id SET DEFAULT nextval('public.inventory_logs_log_id_seq'::regclass);


--
-- Name: order_details order_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details ALTER COLUMN order_detail_id SET DEFAULT nextval('public.order_details_order_detail_id_seq'::regclass);


--
-- Name: order_promotions order_promo_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_promotions ALTER COLUMN order_promo_id SET DEFAULT nextval('public.order_promotions_order_promo_id_seq'::regclass);


--
-- Name: orders order_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN order_id SET DEFAULT nextval('public.orders_order_id_seq'::regclass);


--
-- Name: preset_items preset_item_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preset_items ALTER COLUMN preset_item_id SET DEFAULT nextval('public.preset_items_preset_item_id_seq'::regclass);


--
-- Name: presets preset_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presets ALTER COLUMN preset_id SET DEFAULT nextval('public.presets_preset_id_seq'::regclass);


--
-- Name: product_categories category_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories ALTER COLUMN category_id SET DEFAULT nextval('public.product_categories_category_id_seq'::regclass);


--
-- Name: products product_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products ALTER COLUMN product_id SET DEFAULT nextval('public.products_product_id_seq'::regclass);


--
-- Name: promotions promo_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotions ALTER COLUMN promo_id SET DEFAULT nextval('public.promotions_promo_id_seq'::regclass);


--
-- Name: purchase_order_details po_detail_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_details ALTER COLUMN po_detail_id SET DEFAULT nextval('public.purchase_order_details_po_detail_id_seq'::regclass);


--
-- Name: purchase_orders po_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders ALTER COLUMN po_id SET DEFAULT nextval('public.purchase_orders_po_id_seq'::regclass);


--
-- Name: refresh_tokens token_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens ALTER COLUMN token_id SET DEFAULT nextval('public.refresh_tokens_token_id_seq'::regclass);


--
-- Name: service_categories category_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_categories ALTER COLUMN category_id SET DEFAULT nextval('public.service_categories_category_id_seq'::regclass);


--
-- Name: service_chemical_usages usage_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_chemical_usages ALTER COLUMN usage_id SET DEFAULT nextval('public.service_chemical_usages_usage_id_seq'::regclass);


--
-- Name: service_history history_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history ALTER COLUMN history_id SET DEFAULT nextval('public.service_history_history_id_seq'::regclass);


--
-- Name: service_sessions session_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions ALTER COLUMN session_id SET DEFAULT nextval('public.service_sessions_session_id_seq'::regclass);


--
-- Name: services service_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services ALTER COLUMN service_id SET DEFAULT nextval('public.services_service_id_seq'::regclass);


--
-- Name: staff staff_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff ALTER COLUMN staff_id SET DEFAULT nextval('public.staff_staff_id_seq'::regclass);


--
-- Name: staff_credentials credential_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_credentials ALTER COLUMN credential_id SET DEFAULT nextval('public.staff_credentials_credential_id_seq'::regclass);


--
-- Name: stock_alerts alert_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_alerts ALTER COLUMN alert_id SET DEFAULT nextval('public.stock_alerts_alert_id_seq'::regclass);


--
-- Name: suppliers supplier_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suppliers ALTER COLUMN supplier_id SET DEFAULT nextval('public.suppliers_supplier_id_seq'::regclass);


--
-- Name: vouchers voucher_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers ALTER COLUMN voucher_id SET DEFAULT nextval('public.vouchers_voucher_id_seq'::regclass);


--
-- Data for Name: appointments; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.appointments (appointment_id, customer_id, service_id, staff_id, appointment_time, status) FROM stdin;
1	2	2	3	2026-12-06 13:00:00	CONFIRMED
2	30	4	\N	2026-12-06 18:30:00	CONFIRMED
3	19	7	4	2026-12-06 13:00:00	PENDING
4	26	2	\N	2026-12-06 17:00:00	CONFIRMED
5	52	4	\N	2026-12-07 16:00:00	CONFIRMED
6	44	7	\N	2026-12-07 16:30:00	PENDING
7	45	4	\N	2026-12-08 12:00:00	CONFIRMED
8	40	5	5	2026-12-08 16:30:00	CONFIRMED
9	13	1	4	2026-12-08 11:00:00	CONFIRMED
10	23	6	3	2026-12-09 12:30:00	CONFIRMED
11	37	4	3	2026-12-09 14:30:00	CONFIRMED
12	50	3	4	2026-12-10 12:30:00	CONFIRMED
13	26	3	6	2026-12-10 12:30:00	PENDING
14	28	1	6	2026-12-11 17:30:00	CONFIRMED
15	57	1	\N	2026-12-11 14:00:00	CONFIRMED
16	62	5	\N	2026-12-11 17:30:00	PENDING
17	30	4	4	2026-12-11 15:30:00	CONFIRMED
18	33	8	\N	2026-12-11 15:30:00	PENDING
19	60	6	\N	2026-12-12 11:30:00	PENDING
20	31	1	5	2026-12-12 18:00:00	CONFIRMED
21	8	7	4	2026-12-12 11:30:00	CONFIRMED
22	22	2	6	2026-12-13 18:00:00	PENDING
23	41	1	5	2026-12-13 12:00:00	CONFIRMED
24	4	1	6	2026-12-13 15:30:00	CONFIRMED
25	1	5	\N	2026-12-13 16:00:00	CONFIRMED
26	13	6	6	2026-12-13 16:30:00	PENDING
27	8	2	6	2026-12-01 11:00:00	DONE
28	18	4	3	2026-11-19 11:00:00	CANCELLED
29	29	5	4	2026-11-23 16:00:00	DONE
30	1	5	3	2026-11-26 15:00:00	DONE
31	57	6	5	2026-11-14 15:00:00	DONE
32	10	1	6	2026-11-17 17:00:00	DONE
33	15	6	5	2026-11-08 16:00:00	DONE
34	23	1	5	2026-11-07 17:00:00	DONE
35	17	7	4	2026-11-14 13:00:00	DONE
36	28	7	4	2026-11-06 14:00:00	DONE
37	45	3	4	2026-12-05 17:00:00	DONE
38	51	4	3	2026-12-02 14:00:00	DONE
39	41	8	6	2026-11-21 15:00:00	DONE
40	16	5	3	2026-11-16 14:00:00	DONE
41	18	4	4	2026-12-02 17:00:00	DONE
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.audit_logs (audit_id, staff_id, action, target_type, target_id, old_value, new_value, ip_address, acted_at) FROM stdin;
1	1	LOGIN	staff	1	\N	\N	127.0.0.1	2026-12-06 11:12:17.757283
2	2	LOGIN	staff	2	\N	\N	127.0.0.1	2026-12-06 11:12:17.858143
3	3	LOGIN	staff	3	\N	\N	127.0.0.1	2026-12-06 11:12:17.952326
4	4	LOGIN	staff	4	\N	\N	127.0.0.1	2026-12-06 11:12:18.045258
5	5	LOGIN	staff	5	\N	\N	127.0.0.1	2026-12-06 11:12:18.140432
6	6	LOGIN	staff	6	\N	\N	127.0.0.1	2026-12-06 11:12:18.233777
7	5	OPEN_SESSION	service_sessions	1	\N	{"staff_id": 5, "customer_id": 10, "table_number": "T01"}	127.0.0.1	2026-11-06 12:57:00
8	5	CONFIRM_PAYMENT	orders	1	\N	{"net": 2700, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-06 12:57:00
9	2	OPEN_SESSION	service_sessions	2	\N	{"staff_id": 2, "customer_id": 26, "table_number": "T02"}	127.0.0.1	2026-11-06 14:21:00
10	2	CONFIRM_PAYMENT	orders	2	\N	{"net": 2700, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-06 14:21:00
11	6	OPEN_SESSION	service_sessions	3	\N	{"staff_id": 6, "customer_id": 24, "table_number": "T03"}	127.0.0.1	2026-11-06 14:26:00
12	6	CONFIRM_PAYMENT	orders	3	\N	{"net": 2390, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-06 14:26:00
13	5	OPEN_SESSION	service_sessions	4	\N	{"staff_id": 5, "customer_id": 9, "table_number": "T04"}	127.0.0.1	2026-11-06 15:19:00
14	5	CONFIRM_PAYMENT	orders	4	\N	{"net": 320, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-06 15:19:00
15	2	OPEN_SESSION	service_sessions	5	\N	{"staff_id": 2, "customer_id": 16, "table_number": "T05"}	127.0.0.1	2026-11-06 16:13:00
16	2	CONFIRM_PAYMENT	orders	5	\N	{"net": 1890, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-06 16:13:00
17	2	CREATE_PO	purchase_orders	1	\N	{"items": [{"unit_cost": 250, "unit_type": "PACK", "product_id": 1, "quantity_ordered": 3}, {"unit_cost": 1200, "unit_type": "PACK", "product_id": 5, "quantity_ordered": 1}], "supplier_id": 1}	127.0.0.1	2026-11-07 12:24:00
18	3	RECEIVE_PO	purchase_orders	1	\N	\N	127.0.0.1	2026-11-07 12:24:00
19	2	OPEN_SESSION	service_sessions	6	\N	{"staff_id": 2, "customer_id": 36, "table_number": "T01"}	127.0.0.1	2026-11-07 12:24:00
20	2	CONFIRM_PAYMENT	orders	6	\N	{"net": 3300, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-07 12:24:00
21	6	OPEN_SESSION	service_sessions	7	\N	{"staff_id": 6, "customer_id": 17, "table_number": "T02"}	127.0.0.1	2026-11-07 13:58:00
22	6	CONFIRM_PAYMENT	orders	7	\N	{"net": 1520, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-07 13:58:00
23	4	OPEN_SESSION	service_sessions	8	\N	{"staff_id": 4, "customer_id": 51, "table_number": "T03"}	127.0.0.1	2026-11-07 13:59:00
24	4	CONFIRM_PAYMENT	orders	8	\N	{"net": 2500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-07 13:59:00
25	2	OPEN_SESSION	service_sessions	9	\N	{"staff_id": 2, "customer_id": 57, "table_number": "T04"}	127.0.0.1	2026-11-07 15:34:00
26	2	CONFIRM_PAYMENT	orders	9	\N	{"net": 600, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-07 15:34:00
27	4	OPEN_SESSION	service_sessions	10	\N	{"staff_id": 4, "customer_id": 19, "table_number": "T05"}	127.0.0.1	2026-11-07 16:23:00
28	4	CONFIRM_PAYMENT	orders	10	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-07 16:23:00
29	6	OPEN_SESSION	service_sessions	11	\N	{"staff_id": 6, "customer_id": 22, "table_number": "T06"}	127.0.0.1	2026-11-07 17:44:00
30	6	CONFIRM_PAYMENT	orders	11	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-07 17:44:00
31	4	OPEN_SESSION	service_sessions	12	\N	{"staff_id": 4, "customer_id": 32, "table_number": "T07"}	127.0.0.1	2026-11-07 19:10:00
32	4	CONFIRM_PAYMENT	orders	12	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-07 19:10:00
33	5	OPEN_SESSION	service_sessions	13	\N	{"staff_id": 5, "customer_id": 33, "table_number": "T08"}	127.0.0.1	2026-11-07 20:37:00
34	5	CONFIRM_PAYMENT	orders	13	\N	{"net": 170, "promo": 30, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-07 20:37:00
35	5	OPEN_SESSION	service_sessions	14	\N	{"staff_id": 5, "customer_id": 29, "table_number": "T01"}	127.0.0.1	2026-11-07 22:04:00
36	5	CONFIRM_PAYMENT	orders	14	\N	{"net": 1122, "promo": 198, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-07 22:04:00
37	6	OPEN_SESSION	service_sessions	15	\N	{"staff_id": 6, "customer_id": 8, "table_number": "T01"}	127.0.0.1	2026-11-08 12:04:00
38	6	CONFIRM_PAYMENT	orders	15	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 600}	127.0.0.1	2026-11-08 12:04:00
39	5	OPEN_SESSION	service_sessions	16	\N	{"staff_id": 5, "customer_id": 53, "table_number": "T02"}	127.0.0.1	2026-11-08 14:14:00
40	5	CONFIRM_PAYMENT	orders	16	\N	{"net": 4000, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-08 14:14:00
41	3	OPEN_SESSION	service_sessions	17	\N	{"staff_id": 3, "customer_id": 20, "table_number": "T03"}	127.0.0.1	2026-11-08 14:11:00
42	3	CONFIRM_PAYMENT	orders	17	\N	{"net": 200, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-08 14:11:00
43	2	OPEN_SESSION	service_sessions	18	\N	{"staff_id": 2, "customer_id": 2, "table_number": "T04"}	127.0.0.1	2026-11-08 16:00:00
44	2	CONFIRM_PAYMENT	orders	18	\N	{"net": 990, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-08 16:00:00
45	4	OPEN_SESSION	service_sessions	19	\N	{"staff_id": 4, "customer_id": 1, "table_number": "T05"}	127.0.0.1	2026-11-08 17:07:00
46	4	CONFIRM_PAYMENT	orders	19	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 1800}	127.0.0.1	2026-11-08 17:07:00
47	5	OPEN_SESSION	service_sessions	20	\N	{"staff_id": 5, "customer_id": 30, "table_number": "T06"}	127.0.0.1	2026-11-08 18:55:00
48	5	CONFIRM_PAYMENT	orders	20	\N	{"net": 1400, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-08 18:55:00
49	4	OPEN_SESSION	service_sessions	21	\N	{"staff_id": 4, "customer_id": 57, "table_number": "T07"}	127.0.0.1	2026-11-08 19:41:00
50	4	CONFIRM_PAYMENT	orders	21	\N	{"net": 2200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-08 19:41:00
51	4	OPEN_SESSION	service_sessions	22	\N	{"staff_id": 4, "customer_id": 32, "table_number": "T01"}	127.0.0.1	2026-11-09 11:49:00
52	4	CONFIRM_PAYMENT	orders	22	\N	{"net": 1200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-09 11:49:00
53	6	OPEN_SESSION	service_sessions	23	\N	{"staff_id": 6, "customer_id": 57, "table_number": "T02"}	127.0.0.1	2026-11-09 13:15:00
54	6	CONFIRM_PAYMENT	orders	23	\N	{"net": 600, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-09 13:15:00
55	2	OPEN_SESSION	service_sessions	24	\N	{"staff_id": 2, "customer_id": 24, "table_number": "T03"}	127.0.0.1	2026-11-09 14:10:00
56	2	CONFIRM_PAYMENT	orders	24	\N	{"net": 600, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-09 14:10:00
57	5	OPEN_SESSION	service_sessions	25	\N	{"staff_id": 5, "customer_id": 22, "table_number": "T04"}	127.0.0.1	2026-11-09 16:05:00
58	5	CONFIRM_PAYMENT	orders	25	\N	{"net": 2500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-09 16:05:00
59	3	OPEN_SESSION	service_sessions	26	\N	{"staff_id": 3, "customer_id": 62, "table_number": "T01"}	127.0.0.1	2026-11-10 11:44:00
60	3	CONFIRM_PAYMENT	orders	26	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-10 11:44:00
61	5	OPEN_SESSION	service_sessions	27	\N	{"staff_id": 5, "customer_id": 46, "table_number": "T02"}	127.0.0.1	2026-11-10 13:16:00
62	5	CONFIRM_PAYMENT	orders	27	\N	{"net": 1080, "promo": 120, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-10 13:16:00
63	5	OPEN_SESSION	service_sessions	28	\N	{"staff_id": 5, "customer_id": 8, "table_number": "T03"}	127.0.0.1	2026-11-10 14:49:00
64	5	CONFIRM_PAYMENT	orders	28	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 790}	127.0.0.1	2026-11-10 14:49:00
65	2	OPEN_SESSION	service_sessions	29	\N	{"staff_id": 2, "customer_id": 41, "table_number": "T04"}	127.0.0.1	2026-11-10 16:23:00
66	2	CONFIRM_PAYMENT	orders	29	\N	{"net": 2100, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-10 16:23:00
67	6	OPEN_SESSION	service_sessions	30	\N	{"staff_id": 6, "customer_id": 30, "table_number": "T01"}	127.0.0.1	2026-11-12 11:46:00
68	6	CONFIRM_PAYMENT	orders	30	\N	{"net": 1200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-12 11:46:00
69	4	OPEN_SESSION	service_sessions	31	\N	{"staff_id": 4, "customer_id": 8, "table_number": "T02"}	127.0.0.1	2026-11-12 13:18:00
70	4	CONFIRM_PAYMENT	orders	31	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-12 13:18:00
71	4	OPEN_SESSION	service_sessions	32	\N	{"staff_id": 4, "customer_id": 59, "table_number": "T03"}	127.0.0.1	2026-11-12 14:26:00
72	4	CONFIRM_PAYMENT	orders	32	\N	{"net": 600, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-12 14:26:00
73	3	OPEN_SESSION	service_sessions	33	\N	{"staff_id": 3, "customer_id": 55, "table_number": "T04"}	127.0.0.1	2026-11-12 16:46:00
74	3	CONFIRM_PAYMENT	orders	33	\N	{"net": 800, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-12 16:46:00
75	2	OPEN_SESSION	service_sessions	34	\N	{"staff_id": 2, "customer_id": 29, "table_number": "T05"}	127.0.0.1	2026-11-12 17:03:00
76	2	CONFIRM_PAYMENT	orders	34	\N	{"net": 1500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-12 17:03:00
77	6	OPEN_SESSION	service_sessions	35	\N	{"staff_id": 6, "customer_id": 51, "table_number": "T01"}	127.0.0.1	2026-11-13 11:39:00
78	6	CONFIRM_PAYMENT	orders	35	\N	{"net": 1800, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-13 11:39:00
79	4	OPEN_SESSION	service_sessions	36	\N	{"staff_id": 4, "customer_id": 12, "table_number": "T02"}	127.0.0.1	2026-11-13 12:45:00
80	4	CONFIRM_PAYMENT	orders	36	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 790}	127.0.0.1	2026-11-13 12:45:00
81	5	OPEN_SESSION	service_sessions	37	\N	{"staff_id": 5, "customer_id": 27, "table_number": "T03"}	127.0.0.1	2026-11-13 14:32:00
82	5	CONFIRM_PAYMENT	orders	37	\N	{"net": 1500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-13 14:32:00
83	3	OPEN_SESSION	service_sessions	38	\N	{"staff_id": 3, "customer_id": 23, "table_number": "T04"}	127.0.0.1	2026-11-13 15:42:00
84	3	CONFIRM_PAYMENT	orders	38	\N	{"net": 1200, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-13 15:42:00
85	3	OPEN_SESSION	service_sessions	39	\N	{"staff_id": 3, "customer_id": 1, "table_number": "T01"}	127.0.0.1	2026-11-14 11:49:00
86	3	CONFIRM_PAYMENT	orders	39	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-14 11:49:00
87	6	OPEN_SESSION	service_sessions	40	\N	{"staff_id": 6, "customer_id": 39, "table_number": "T02"}	127.0.0.1	2026-11-14 13:20:00
88	6	CONFIRM_PAYMENT	orders	40	\N	{"net": 990, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-14 13:20:00
89	2	OPEN_SESSION	service_sessions	41	\N	{"staff_id": 2, "customer_id": 2, "table_number": "T03"}	127.0.0.1	2026-11-14 14:11:00
90	2	CONFIRM_PAYMENT	orders	41	\N	{"net": 1200, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-14 14:11:00
91	5	OPEN_SESSION	service_sessions	42	\N	{"staff_id": 5, "customer_id": 49, "table_number": "T04"}	127.0.0.1	2026-11-14 15:21:00
92	5	CONFIRM_PAYMENT	orders	42	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-14 15:21:00
93	5	OPEN_SESSION	service_sessions	43	\N	{"staff_id": 5, "customer_id": 60, "table_number": "T05"}	127.0.0.1	2026-11-14 16:38:00
94	5	CONFIRM_PAYMENT	orders	43	\N	{"net": 540, "promo": 60, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-14 16:38:00
95	4	OPEN_SESSION	service_sessions	44	\N	{"staff_id": 4, "customer_id": 16, "table_number": "T06"}	127.0.0.1	2026-11-14 18:21:00
96	4	CONFIRM_PAYMENT	orders	44	\N	{"net": 2500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-14 18:21:00
97	6	OPEN_SESSION	service_sessions	45	\N	{"staff_id": 6, "customer_id": 26, "table_number": "T01"}	127.0.0.1	2026-11-15 11:55:00
98	6	CONFIRM_PAYMENT	orders	45	\N	{"net": 1590, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-15 11:55:00
99	5	OPEN_SESSION	service_sessions	46	\N	{"staff_id": 5, "customer_id": 27, "table_number": "T02"}	127.0.0.1	2026-11-15 13:57:00
100	5	CONFIRM_PAYMENT	orders	46	\N	{"net": 1400, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-15 13:57:00
101	6	OPEN_SESSION	service_sessions	47	\N	{"staff_id": 6, "customer_id": 13, "table_number": "T03"}	127.0.0.1	2026-11-15 14:15:00
102	6	CONFIRM_PAYMENT	orders	47	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 1200}	127.0.0.1	2026-11-15 14:15:00
103	2	VOID_ORDER	orders	47	{"net": 0, "status": "COMPLETED"}	{"reason": "ลูกค้าขอยกเลิก กดซ้ำ", "status": "VOIDED"}	127.0.0.1	2026-11-15 14:15:00
104	5	OPEN_SESSION	service_sessions	48	\N	{"staff_id": 5, "customer_id": 62, "table_number": "T04"}	127.0.0.1	2026-11-15 16:57:00
105	5	CONFIRM_PAYMENT	orders	48	\N	{"net": 520, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-15 16:57:00
106	4	OPEN_SESSION	service_sessions	49	\N	{"staff_id": 4, "customer_id": 30, "table_number": "T05"}	127.0.0.1	2026-11-15 17:08:00
107	4	CONFIRM_PAYMENT	orders	49	\N	{"net": 1500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-15 17:08:00
108	3	OPEN_SESSION	service_sessions	50	\N	{"staff_id": 3, "customer_id": 34, "table_number": "T06"}	127.0.0.1	2026-11-15 17:53:00
109	3	CONFIRM_PAYMENT	orders	50	\N	{"net": 2200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-15 17:53:00
110	5	OPEN_SESSION	service_sessions	51	\N	{"staff_id": 5, "customer_id": 32, "table_number": "T01"}	127.0.0.1	2026-11-16 11:42:00
111	5	CONFIRM_PAYMENT	orders	51	\N	{"net": 1500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-16 11:42:00
112	3	OPEN_SESSION	service_sessions	52	\N	{"staff_id": 3, "customer_id": 18, "table_number": "T02"}	127.0.0.1	2026-11-16 13:00:00
113	3	CONFIRM_PAYMENT	orders	52	\N	{"net": 2200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-16 13:00:00
114	4	OPEN_SESSION	service_sessions	53	\N	{"staff_id": 4, "customer_id": 55, "table_number": "T03"}	127.0.0.1	2026-11-16 14:09:00
115	4	CONFIRM_PAYMENT	orders	53	\N	{"net": 200, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-16 14:09:00
116	5	OPEN_SESSION	service_sessions	54	\N	{"staff_id": 5, "customer_id": 4, "table_number": "T04"}	127.0.0.1	2026-11-16 15:24:00
117	5	CONFIRM_PAYMENT	orders	54	\N	{"net": 0, "promo": 200, "method": "VOUCHER", "voucher": 2000}	127.0.0.1	2026-11-16 15:24:00
118	2	CREATE_PO	purchase_orders	2	\N	{"items": [{"unit_cost": 250, "unit_type": "PACK", "product_id": 1, "quantity_ordered": 3}, {"unit_cost": 1200, "unit_type": "PACK", "product_id": 5, "quantity_ordered": 1}], "supplier_id": 1}	127.0.0.1	2026-11-17 11:47:00
119	3	RECEIVE_PO	purchase_orders	2	\N	\N	127.0.0.1	2026-11-17 11:47:00
120	6	OPEN_SESSION	service_sessions	55	\N	{"staff_id": 6, "customer_id": 59, "table_number": "T01"}	127.0.0.1	2026-11-17 11:47:00
121	6	CONFIRM_PAYMENT	orders	55	\N	{"net": 1500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-17 11:47:00
122	5	OPEN_SESSION	service_sessions	56	\N	{"staff_id": 5, "customer_id": 1, "table_number": "T02"}	127.0.0.1	2026-11-17 13:04:00
123	5	CONFIRM_PAYMENT	orders	56	\N	{"net": 1500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-17 13:04:00
124	4	OPEN_SESSION	service_sessions	57	\N	{"staff_id": 4, "customer_id": 56, "table_number": "T03"}	127.0.0.1	2026-11-17 15:14:00
125	4	CONFIRM_PAYMENT	orders	57	\N	{"net": 3060, "promo": 540, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-17 15:14:00
126	5	OPEN_SESSION	service_sessions	58	\N	{"staff_id": 5, "customer_id": 43, "table_number": "T04"}	127.0.0.1	2026-11-17 15:23:00
127	5	CONFIRM_PAYMENT	orders	58	\N	{"net": 1200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-17 15:23:00
128	3	OPEN_SESSION	service_sessions	59	\N	{"staff_id": 3, "customer_id": 19, "table_number": "T01"}	127.0.0.1	2026-11-19 11:52:00
129	3	CONFIRM_PAYMENT	orders	59	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-19 11:52:00
130	4	OPEN_SESSION	service_sessions	60	\N	{"staff_id": 4, "customer_id": 36, "table_number": "T02"}	127.0.0.1	2026-11-19 13:41:00
131	4	CONFIRM_PAYMENT	orders	60	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-19 13:41:00
132	2	OPEN_SESSION	service_sessions	61	\N	{"staff_id": 2, "customer_id": 53, "table_number": "T03"}	127.0.0.1	2026-11-19 15:41:00
133	2	CONFIRM_PAYMENT	orders	61	\N	{"net": 2700, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-19 15:41:00
134	4	OPEN_SESSION	service_sessions	62	\N	{"staff_id": 4, "customer_id": 6, "table_number": "T01"}	127.0.0.1	2026-11-20 12:02:00
135	4	CONFIRM_PAYMENT	orders	62	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-20 12:02:00
136	2	VOID_ORDER	orders	62	{"net": 200, "status": "COMPLETED"}	{"reason": "ลูกค้าขอยกเลิก กดซ้ำ", "status": "VOIDED"}	127.0.0.1	2026-11-20 12:02:00
137	4	OPEN_SESSION	service_sessions	63	\N	{"staff_id": 4, "customer_id": 47, "table_number": "T02"}	127.0.0.1	2026-11-20 12:52:00
138	4	CONFIRM_PAYMENT	orders	63	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-20 12:52:00
139	6	OPEN_SESSION	service_sessions	64	\N	{"staff_id": 6, "customer_id": 37, "table_number": "T03"}	127.0.0.1	2026-11-20 14:20:00
140	6	CONFIRM_PAYMENT	orders	64	\N	{"net": 170, "promo": 30, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-20 14:20:00
141	2	OPEN_SESSION	service_sessions	65	\N	{"staff_id": 2, "customer_id": 1, "table_number": "T04"}	127.0.0.1	2026-11-20 16:55:00
142	2	CONFIRM_PAYMENT	orders	65	\N	{"net": 1400, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-20 16:55:00
143	3	OPEN_SESSION	service_sessions	66	\N	{"staff_id": 3, "customer_id": 8, "table_number": "T05"}	127.0.0.1	2026-11-20 18:14:00
144	3	CONFIRM_PAYMENT	orders	66	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2400}	127.0.0.1	2026-11-20 18:14:00
145	6	OPEN_SESSION	service_sessions	67	\N	{"staff_id": 6, "customer_id": 33, "table_number": "T01"}	127.0.0.1	2026-11-21 11:21:00
146	6	CONFIRM_PAYMENT	orders	67	\N	{"net": 1200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-21 11:21:00
147	3	OPEN_SESSION	service_sessions	68	\N	{"staff_id": 3, "customer_id": 51, "table_number": "T02"}	127.0.0.1	2026-11-21 14:05:00
148	3	CONFIRM_PAYMENT	orders	68	\N	{"net": 2430, "promo": 270, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-21 14:05:00
149	2	OPEN_SESSION	service_sessions	69	\N	{"staff_id": 2, "customer_id": 48, "table_number": "T03"}	127.0.0.1	2026-11-21 14:51:00
150	2	CONFIRM_PAYMENT	orders	69	\N	{"net": 1200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-21 14:51:00
151	3	OPEN_SESSION	service_sessions	70	\N	{"staff_id": 3, "customer_id": 63, "table_number": "T04"}	127.0.0.1	2026-11-21 15:35:00
152	3	CONFIRM_PAYMENT	orders	70	\N	{"net": 600, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-21 15:35:00
153	4	OPEN_SESSION	service_sessions	71	\N	{"staff_id": 4, "customer_id": 32, "table_number": "T05"}	127.0.0.1	2026-11-21 16:35:00
154	4	CONFIRM_PAYMENT	orders	71	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-21 16:35:00
155	6	OPEN_SESSION	service_sessions	72	\N	{"staff_id": 6, "customer_id": 11, "table_number": "T06"}	127.0.0.1	2026-11-21 18:03:00
156	6	CONFIRM_PAYMENT	orders	72	\N	{"net": 1500, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-21 18:03:00
157	3	OPEN_SESSION	service_sessions	73	\N	{"staff_id": 3, "customer_id": 49, "table_number": "T01"}	127.0.0.1	2026-11-22 11:26:00
158	3	CONFIRM_PAYMENT	orders	73	\N	{"net": 1200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-22 11:26:00
159	2	OPEN_SESSION	service_sessions	74	\N	{"staff_id": 2, "customer_id": 18, "table_number": "T02"}	127.0.0.1	2026-11-22 13:22:00
160	2	CONFIRM_PAYMENT	orders	74	\N	{"net": 2200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-22 13:22:00
161	2	OPEN_SESSION	service_sessions	75	\N	{"staff_id": 2, "customer_id": 10, "table_number": "T03"}	127.0.0.1	2026-11-22 14:48:00
162	2	CONFIRM_PAYMENT	orders	75	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2400}	127.0.0.1	2026-11-22 14:48:00
163	5	OPEN_SESSION	service_sessions	76	\N	{"staff_id": 5, "customer_id": 32, "table_number": "T04"}	127.0.0.1	2026-11-22 15:58:00
164	5	CONFIRM_PAYMENT	orders	76	\N	{"net": 170, "promo": 30, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-22 15:58:00
165	3	OPEN_SESSION	service_sessions	77	\N	{"staff_id": 3, "customer_id": 17, "table_number": "T05"}	127.0.0.1	2026-11-22 16:58:00
166	3	CONFIRM_PAYMENT	orders	77	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-22 16:58:00
167	3	OPEN_SESSION	service_sessions	78	\N	{"staff_id": 3, "customer_id": 19, "table_number": "T06"}	127.0.0.1	2026-11-22 18:29:00
168	3	CONFIRM_PAYMENT	orders	78	\N	{"net": 2200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-22 18:29:00
169	3	OPEN_SESSION	service_sessions	79	\N	{"staff_id": 3, "customer_id": 32, "table_number": "T07"}	127.0.0.1	2026-11-22 20:03:00
170	3	CONFIRM_PAYMENT	orders	79	\N	{"net": 1800, "promo": 200, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-22 20:03:00
171	3	OPEN_SESSION	service_sessions	80	\N	{"staff_id": 3, "customer_id": 57, "table_number": "T01"}	127.0.0.1	2026-11-23 11:55:00
172	3	CONFIRM_PAYMENT	orders	80	\N	{"net": 2500, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-23 11:55:00
173	3	OPEN_SESSION	service_sessions	81	\N	{"staff_id": 3, "customer_id": 21, "table_number": "T02"}	127.0.0.1	2026-11-23 14:21:00
174	3	CONFIRM_PAYMENT	orders	81	\N	{"net": 4120, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-23 14:21:00
175	3	OPEN_SESSION	service_sessions	82	\N	{"staff_id": 3, "customer_id": 15, "table_number": "T03"}	127.0.0.1	2026-11-23 14:12:00
176	3	CONFIRM_PAYMENT	orders	82	\N	{"net": 1200, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-23 14:12:00
177	2	OPEN_SESSION	service_sessions	83	\N	{"staff_id": 2, "customer_id": 5, "table_number": "T04"}	127.0.0.1	2026-11-23 15:16:00
178	2	CONFIRM_PAYMENT	orders	83	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 1200}	127.0.0.1	2026-11-23 15:16:00
179	6	OPEN_SESSION	service_sessions	84	\N	{"staff_id": 6, "customer_id": 22, "table_number": "T05"}	127.0.0.1	2026-11-23 16:35:00
180	6	CONFIRM_PAYMENT	orders	84	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-23 16:35:00
181	6	OPEN_SESSION	service_sessions	85	\N	{"staff_id": 6, "customer_id": 46, "table_number": "T06"}	127.0.0.1	2026-11-23 18:33:00
182	6	CONFIRM_PAYMENT	orders	85	\N	{"net": 200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-23 18:33:00
183	3	OPEN_SESSION	service_sessions	86	\N	{"staff_id": 3, "customer_id": 12, "table_number": "T01"}	127.0.0.1	2026-11-24 12:34:00
184	3	CONFIRM_PAYMENT	orders	86	\N	{"net": 0, "promo": 80, "method": "VOUCHER", "voucher": 720}	127.0.0.1	2026-11-24 12:34:00
185	3	OPEN_SESSION	service_sessions	87	\N	{"staff_id": 3, "customer_id": 8, "table_number": "T02"}	127.0.0.1	2026-11-24 13:17:00
186	3	CONFIRM_PAYMENT	orders	87	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2500}	127.0.0.1	2026-11-24 13:17:00
187	6	OPEN_SESSION	service_sessions	88	\N	{"staff_id": 6, "customer_id": 43, "table_number": "T03"}	127.0.0.1	2026-11-24 14:03:00
188	6	CONFIRM_PAYMENT	orders	88	\N	{"net": 3090, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-24 14:03:00
216	2	CONFIRM_PAYMENT	orders	100	\N	{"net": 2125, "promo": 375, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-11-28 13:48:00
217	5	OPEN_SESSION	service_sessions	101	\N	{"staff_id": 5, "customer_id": 34, "table_number": "T04"}	127.0.0.1	2026-11-28 16:08:00
218	5	CONFIRM_PAYMENT	orders	101	\N	{"net": 3731.5, "promo": 658.5, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-28 16:08:00
219	6	OPEN_SESSION	service_sessions	102	\N	{"staff_id": 6, "customer_id": 41, "table_number": "T05"}	127.0.0.1	2026-11-28 16:56:00
220	6	CONFIRM_PAYMENT	orders	102	\N	{"net": 1500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-28 16:56:00
221	4	OPEN_SESSION	service_sessions	103	\N	{"staff_id": 4, "customer_id": 28, "table_number": "T06"}	127.0.0.1	2026-11-28 18:24:00
222	4	CONFIRM_PAYMENT	orders	103	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-28 18:24:00
223	3	OPEN_SESSION	service_sessions	104	\N	{"staff_id": 3, "customer_id": 9, "table_number": "T07"}	127.0.0.1	2026-11-28 20:16:00
224	3	CONFIRM_PAYMENT	orders	104	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2000}	127.0.0.1	2026-11-28 20:16:00
225	6	OPEN_SESSION	service_sessions	105	\N	{"staff_id": 6, "customer_id": 45, "table_number": "T01"}	127.0.0.1	2026-11-29 11:45:00
226	6	CONFIRM_PAYMENT	orders	105	\N	{"net": 200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-29 11:45:00
227	6	OPEN_SESSION	service_sessions	106	\N	{"staff_id": 6, "customer_id": 12, "table_number": "T02"}	127.0.0.1	2026-11-29 13:22:00
228	6	CONFIRM_PAYMENT	orders	106	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 200}	127.0.0.1	2026-11-29 13:22:00
229	2	OPEN_SESSION	service_sessions	107	\N	{"staff_id": 2, "customer_id": 61, "table_number": "T03"}	127.0.0.1	2026-11-29 14:07:00
230	2	CONFIRM_PAYMENT	orders	107	\N	{"net": 2500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-29 14:07:00
189	2	OPEN_SESSION	service_sessions	89	\N	{"staff_id": 2, "customer_id": 58, "table_number": "T04"}	127.0.0.1	2026-11-24 15:55:00
190	2	CONFIRM_PAYMENT	orders	89	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-24 15:55:00
191	2	ADJUST_STOCK	products	7	{"stock": 250}	{"type": "DAMAGE", "stock": 130, "reason": "ขวดแตกตอนจัดชั้น"}	127.0.0.1	2026-11-26 11:58:00
192	3	OPEN_SESSION	service_sessions	90	\N	{"staff_id": 3, "customer_id": 55, "table_number": "T01"}	127.0.0.1	2026-11-26 11:58:00
193	3	CONFIRM_PAYMENT	orders	90	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-26 11:58:00
194	4	OPEN_SESSION	service_sessions	91	\N	{"staff_id": 4, "customer_id": 43, "table_number": "T02"}	127.0.0.1	2026-11-26 14:13:00
195	4	CONFIRM_PAYMENT	orders	91	\N	{"net": 3300, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-26 14:13:00
196	3	OPEN_SESSION	service_sessions	92	\N	{"staff_id": 3, "customer_id": 24, "table_number": "T03"}	127.0.0.1	2026-11-26 14:54:00
197	3	CONFIRM_PAYMENT	orders	92	\N	{"net": 1320, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-26 14:54:00
198	4	OPEN_SESSION	service_sessions	93	\N	{"staff_id": 4, "customer_id": 46, "table_number": "T04"}	127.0.0.1	2026-11-26 16:03:00
199	4	CONFIRM_PAYMENT	orders	93	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-26 16:03:00
200	3	OPEN_SESSION	service_sessions	94	\N	{"staff_id": 3, "customer_id": 60, "table_number": "T05"}	127.0.0.1	2026-11-26 16:56:00
201	3	CONFIRM_PAYMENT	orders	94	\N	{"net": 1500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-26 16:56:00
202	2	CREATE_PO	purchase_orders	3	\N	{"items": [{"unit_cost": 250, "unit_type": "PACK", "product_id": 1, "quantity_ordered": 3}, {"unit_cost": 1200, "unit_type": "PACK", "product_id": 5, "quantity_ordered": 1}], "supplier_id": 1}	127.0.0.1	2026-11-27 12:40:00
203	3	RECEIVE_PO	purchase_orders	3	\N	\N	127.0.0.1	2026-11-27 12:40:00
204	5	OPEN_SESSION	service_sessions	95	\N	{"staff_id": 5, "customer_id": 30, "table_number": "T01"}	127.0.0.1	2026-11-27 12:40:00
205	5	CONFIRM_PAYMENT	orders	95	\N	{"net": 720, "promo": 80, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-27 12:40:00
206	6	OPEN_SESSION	service_sessions	96	\N	{"staff_id": 6, "customer_id": 2, "table_number": "T02"}	127.0.0.1	2026-11-27 13:24:00
207	6	CONFIRM_PAYMENT	orders	96	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2500}	127.0.0.1	2026-11-27 13:24:00
208	2	VOID_ORDER	orders	96	{"net": 0, "status": "COMPLETED"}	{"reason": "คิดเงินผิดรายการ", "status": "VOIDED"}	127.0.0.1	2026-11-27 13:24:00
209	2	OPEN_SESSION	service_sessions	97	\N	{"staff_id": 2, "customer_id": 48, "table_number": "T03"}	127.0.0.1	2026-11-27 15:54:00
210	2	CONFIRM_PAYMENT	orders	97	\N	{"net": 3000, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-27 15:54:00
211	2	OPEN_SESSION	service_sessions	98	\N	{"staff_id": 2, "customer_id": 20, "table_number": "T01"}	127.0.0.1	2026-11-28 11:36:00
212	2	CONFIRM_PAYMENT	orders	98	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-28 11:36:00
213	5	OPEN_SESSION	service_sessions	99	\N	{"staff_id": 5, "customer_id": 59, "table_number": "T02"}	127.0.0.1	2026-11-28 12:49:00
214	5	CONFIRM_PAYMENT	orders	99	\N	{"net": 1980, "promo": 220, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-28 12:49:00
215	2	OPEN_SESSION	service_sessions	100	\N	{"staff_id": 2, "customer_id": 45, "table_number": "T03"}	127.0.0.1	2026-11-28 13:48:00
253	5	OPEN_SESSION	service_sessions	119	\N	{"staff_id": 5, "customer_id": 4, "table_number": "T02"}	127.0.0.1	2026-12-01 13:10:00
254	5	CONFIRM_PAYMENT	orders	119	\N	{"net": 0, "promo": 108, "method": "VOUCHER", "voucher": 612}	127.0.0.1	2026-12-01 13:10:00
255	6	OPEN_SESSION	service_sessions	120	\N	{"staff_id": 6, "customer_id": 63, "table_number": "T03"}	127.0.0.1	2026-12-01 14:43:00
256	6	CONFIRM_PAYMENT	orders	120	\N	{"net": 3090, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-01 14:43:00
257	5	OPEN_SESSION	service_sessions	121	\N	{"staff_id": 5, "customer_id": 25, "table_number": "T04"}	127.0.0.1	2026-12-01 15:33:00
258	5	CONFIRM_PAYMENT	orders	121	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-01 15:33:00
264	2	CONFIRM_PAYMENT	orders	124	\N	{"net": 2390, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-03 14:21:00
265	2	OPEN_SESSION	service_sessions	125	\N	{"staff_id": 2, "customer_id": 1, "table_number": "T01"}	127.0.0.1	2026-12-04 12:13:00
266	2	CONFIRM_PAYMENT	orders	125	\N	{"net": 2500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-04 12:13:00
267	3	OPEN_SESSION	service_sessions	126	\N	{"staff_id": 3, "customer_id": 31, "table_number": "T02"}	127.0.0.1	2026-12-04 12:42:00
268	3	CONFIRM_PAYMENT	orders	126	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-04 12:42:00
269	6	OPEN_SESSION	service_sessions	127	\N	{"staff_id": 6, "customer_id": 42, "table_number": "T03"}	127.0.0.1	2026-12-04 14:16:00
270	6	CONFIRM_PAYMENT	orders	127	\N	{"net": 200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-04 14:16:00
231	2	OPEN_SESSION	service_sessions	108	\N	{"staff_id": 2, "customer_id": 13, "table_number": "T04"}	127.0.0.1	2026-11-29 14:58:00
232	2	CONFIRM_PAYMENT	orders	108	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2500}	127.0.0.1	2026-11-29 14:58:00
233	6	OPEN_SESSION	service_sessions	109	\N	{"staff_id": 6, "customer_id": 48, "table_number": "T05"}	127.0.0.1	2026-11-29 17:56:00
234	6	CONFIRM_PAYMENT	orders	109	\N	{"net": 2700, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-29 17:56:00
235	6	OPEN_SESSION	service_sessions	110	\N	{"staff_id": 6, "customer_id": 42, "table_number": "T06"}	127.0.0.1	2026-11-29 18:27:00
236	6	CONFIRM_PAYMENT	orders	110	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-11-29 18:27:00
237	6	OPEN_SESSION	service_sessions	111	\N	{"staff_id": 6, "customer_id": 12, "table_number": "T07"}	127.0.0.1	2026-11-29 19:18:00
238	6	CONFIRM_PAYMENT	orders	111	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2200}	127.0.0.1	2026-11-29 19:18:00
239	3	OPEN_SESSION	service_sessions	112	\N	{"staff_id": 3, "customer_id": 12, "table_number": "T08"}	127.0.0.1	2026-11-29 20:59:00
240	3	CONFIRM_PAYMENT	orders	112	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 2500}	127.0.0.1	2026-11-29 20:59:00
241	3	OPEN_SESSION	service_sessions	113	\N	{"staff_id": 3, "customer_id": 2, "table_number": "T01"}	127.0.0.1	2026-11-29 22:40:00
242	3	CONFIRM_PAYMENT	orders	113	\N	{"net": 0, "promo": 0, "method": "VOUCHER", "voucher": 800}	127.0.0.1	2026-11-29 22:40:00
243	2	OPEN_SESSION	service_sessions	114	\N	{"staff_id": 2, "customer_id": 30, "table_number": "T01"}	127.0.0.1	2026-11-30 12:08:00
244	2	CONFIRM_PAYMENT	orders	114	\N	{"net": 510, "promo": 90, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-30 12:08:00
245	2	OPEN_SESSION	service_sessions	115	\N	{"staff_id": 2, "customer_id": 44, "table_number": "T02"}	127.0.0.1	2026-11-30 13:17:00
246	2	CONFIRM_PAYMENT	orders	115	\N	{"net": 600, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-30 13:17:00
247	6	OPEN_SESSION	service_sessions	116	\N	{"staff_id": 6, "customer_id": 1, "table_number": "T03"}	127.0.0.1	2026-11-30 14:47:00
248	6	CONFIRM_PAYMENT	orders	116	\N	{"net": 2800, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-30 14:47:00
249	3	OPEN_SESSION	service_sessions	117	\N	{"staff_id": 3, "customer_id": 46, "table_number": "T04"}	127.0.0.1	2026-11-30 15:29:00
250	3	CONFIRM_PAYMENT	orders	117	\N	{"net": 1590, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-11-30 15:29:00
251	3	OPEN_SESSION	service_sessions	118	\N	{"staff_id": 3, "customer_id": 26, "table_number": "T01"}	127.0.0.1	2026-12-01 13:01:00
252	3	CONFIRM_PAYMENT	orders	118	\N	{"net": 2890, "promo": 510, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-01 13:01:00
259	5	OPEN_SESSION	service_sessions	122	\N	{"staff_id": 5, "customer_id": 19, "table_number": "T01"}	127.0.0.1	2026-12-03 12:06:00
260	5	CONFIRM_PAYMENT	orders	122	\N	{"net": 600, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-03 12:06:00
261	4	OPEN_SESSION	service_sessions	123	\N	{"staff_id": 4, "customer_id": 63, "table_number": "T02"}	127.0.0.1	2026-12-03 12:36:00
262	4	CONFIRM_PAYMENT	orders	123	\N	{"net": 1020, "promo": 180, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-03 12:36:00
263	2	OPEN_SESSION	service_sessions	124	\N	{"staff_id": 2, "customer_id": 23, "table_number": "T03"}	127.0.0.1	2026-12-03 14:21:00
274	5	CONFIRM_PAYMENT	orders	129	\N	{"net": 1800, "promo": 200, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-05 14:08:00
275	4	OPEN_SESSION	service_sessions	130	\N	{"staff_id": 4, "customer_id": 39, "table_number": "T03"}	127.0.0.1	2026-12-05 14:47:00
276	4	CONFIRM_PAYMENT	orders	130	\N	{"net": 200, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-05 14:47:00
277	6	OPEN_SESSION	service_sessions	131	\N	{"staff_id": 6, "customer_id": 11, "table_number": "T04"}	127.0.0.1	2026-12-05 16:18:00
278	6	CONFIRM_PAYMENT	orders	131	\N	{"net": 1190, "promo": 210, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-12-05 16:18:00
279	3	OPEN_SESSION	service_sessions	132	\N	{"staff_id": 3, "customer_id": 48, "table_number": "T05"}	127.0.0.1	2026-12-05 16:47:00
280	3	CONFIRM_PAYMENT	orders	132	\N	{"net": 200, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-05 16:47:00
281	6	OPEN_SESSION	service_sessions	133	\N	{"staff_id": 6, "customer_id": 58, "table_number": "T06"}	127.0.0.1	2026-12-05 19:04:00
282	6	CONFIRM_PAYMENT	orders	133	\N	{"net": 4700, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-05 19:04:00
283	2	OPEN_SESSION	service_sessions	134	\N	{"staff_id": 2, "customer_id": 18, "table_number": "T07"}	127.0.0.1	2026-12-05 19:44:00
286	6	CONFIRM_PAYMENT	orders	135	\N	{"net": 1500, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-06 10:51:21.769
287	3	OPEN_SESSION	service_sessions	136	\N	{"staff_id": 3, "customer_id": 18, "table_number": "T02"}	127.0.0.1	2026-12-06 10:51:21.769
288	3	CONFIRM_PAYMENT	orders	136	\N	{"net": 600, "promo": 0, "method": "CASH", "voucher": 0}	127.0.0.1	2026-12-06 10:51:21.769
271	3	OPEN_SESSION	service_sessions	128	\N	{"staff_id": 3, "customer_id": 54, "table_number": "T01"}	127.0.0.1	2026-12-05 12:25:00
272	3	CONFIRM_PAYMENT	orders	128	\N	{"net": 1500, "promo": 0, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-05 12:25:00
273	5	OPEN_SESSION	service_sessions	129	\N	{"staff_id": 5, "customer_id": 20, "table_number": "T02"}	127.0.0.1	2026-12-05 14:08:00
284	2	CONFIRM_PAYMENT	orders	134	\N	{"net": 1080, "promo": 120, "method": "PROMPTPAY", "voucher": 0}	127.0.0.1	2026-12-05 19:44:00
289	6	OPEN_SESSION	service_sessions	137	\N	{"staff_id": 6, "customer_id": 59, "table_number": "T03"}	127.0.0.1	2026-12-06 10:51:21.769
285	6	OPEN_SESSION	service_sessions	135	\N	{"staff_id": 6, "customer_id": 48, "table_number": "T01"}	127.0.0.1	2026-12-06 10:51:21.769
290	6	CONFIRM_PAYMENT	orders	137	\N	{"net": 3700, "promo": 0, "method": "TRANSFER", "voucher": 0}	127.0.0.1	2026-12-06 10:51:21.769
291	4	OPEN_SESSION	service_sessions	138	\N	{"staff_id": 4, "customer_id": 18, "table_number": "T02"}	127.0.0.1	2026-12-06 10:51:21.769
292	6	OPEN_SESSION	service_sessions	139	\N	{"staff_id": 6, "customer_id": 28, "table_number": "T05"}	127.0.0.1	2026-12-06 10:23:21.788
293	2	OPEN_SESSION	service_sessions	140	\N	{"staff_id": 2, "customer_id": 46, "table_number": "T07"}	127.0.0.1	2026-12-06 10:07:21.809
294	2	CREATE_PO	purchase_orders	4	\N	{"items": [{"unit_cost": 280, "unit_type": "PACK", "product_id": 10, "quantity_ordered": 2}, {"unit_cost": 400, "unit_type": "PACK", "product_id": 8, "quantity_ordered": 2}], "supplier_id": 2}	127.0.0.1	2026-12-06 11:12:21.813519
295	1	LOGIN	staff	1	\N	\N	127.0.0.1	2026-12-06 11:12:33.4995
\.


--
-- Data for Name: customer_vouchers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.customer_vouchers (customer_voucher_id, customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, purchased_at, expired_at, is_active) FROM stdin;
5	6	1	C	0.00	1.0	2026-10-27 11:12:17.636715	2028-04-27 11:12:17.636715	t
6	7	2	C	0.00	1.5	2026-10-27 11:12:17.637416	2028-09-17 11:12:17.637416	t
10	11	2	B	5450.00	0.0	2026-10-27 11:12:17.640286	2027-02-06 11:12:17.640286	t
13	14	6	B	23400.00	0.0	2026-10-27 11:12:17.642186	2028-06-09 11:12:17.642186	t
14	15	4	B	11200.00	0.0	2026-10-27 11:12:17.643004	2027-04-14 11:12:17.643004	t
15	17	1	A	800.00	0.0	2025-11-01 11:12:17.643569	2026-11-06 11:12:17.643569	t
2	1	1	C	0.00	0.0	2026-12-06 11:12:17.5061	2027-12-06 11:12:17.5061	t
9	10	3	A	6320.00	0.0	2026-10-27 11:12:17.639625	2028-08-30 11:12:17.639625	t
4	5	5	A	15600.00	0.0	2026-10-27 11:12:17.635895	2028-06-25 11:12:17.635895	t
7	8	5	B	10960.00	0.0	2026-10-27 11:12:17.638078	2027-11-17 11:12:17.638078	t
8	9	3	A	6720.00	0.0	2026-10-27 11:12:17.638895	2028-10-09 11:12:17.638895	t
12	13	1	B	1245.00	0.0	2026-10-27 11:12:17.641555	2027-02-16 11:12:17.641555	t
11	12	7	A	22840.00	0.0	2026-10-27 11:12:17.640911	2028-02-24 11:12:17.640911	t
1	2	2	A	4550.00	0.0	2026-12-06 11:12:17.5061	2027-12-06 11:12:17.5061	t
3	4	8	B	34888.00	0.0	2026-10-27 11:12:17.634741	2028-10-26 11:12:17.634741	t
\.


--
-- Data for Name: customers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.customers (customer_id, customer_name, phone, dob, password_hash, allergies, address, notes, pdpa_consent_at, created_at) FROM stdin;
1	คุณสมหญิง ใจดี	0812345678	1990-05-12	$2b$10$ufIDWmWjVGRDEFqjJrXp1OMtKc9UYjZ3GRfWvnNM9Fjs74lHhwHTC	แพ้ PPD (สีย้อมผมสีเข้ม) — เคยมีผื่นแดงที่หนังศีรษะ	\N	ชอบสีน้ำตาลอ่อน	2026-12-06 11:12:17.504492	2026-12-06 11:12:17.504492
2	คุณวิภา รักสวย	0898765432	1985-11-03	$2b$10$ufIDWmWjVGRDEFqjJrXp1OMtKc9UYjZ3GRfWvnNM9Fjs74lHhwHTC	\N	\N	\N	2026-12-06 11:12:17.504492	2026-12-06 11:12:17.504492
3	คุณกิตติ หล่อเท่	0861112222	\N	\N	\N	\N	ลูกค้าประจำ ตัดทุกเดือน	\N	2026-12-06 11:12:17.504492
4	คุณธนพร แก้วมณี	0817931254	1988-01-13	\N	แพ้ไทโอไกลโคเลต (น้ำยาดัด)	\N	\N	\N	2025-12-25 11:12:17.603098
5	คุณวิภาวดี ศรีสุข	0987531056	1988-12-26	\N	\N	\N	\N	\N	2026-09-01 11:12:17.603758
6	คุณณัฐธิดา สายสุวรรณ	0894880949	1997-06-02	\N	หนังศีรษะแพ้ง่าย ห้ามใช้ออกซิเดนเกิน 6%	\N	\N	\N	2025-12-28 11:12:17.604216
7	คุณปิยะพงษ์ เพชรรัตน์	0962709116	1992-12-13	\N	แพ้ PPD ในสีย้อมผม มีผื่นแดง	\N	\N	\N	2026-09-20 11:12:17.604593
8	คุณธนพร วงศ์ทอง	0982417965	1980-01-08	\N	\N	\N	\N	2025-11-17 11:12:17.605015	2025-11-17 11:12:17.605015
9	คุณชนิดา รักสวย	0662409065	1978-12-03	\N	\N	\N	\N	\N	2026-05-30 11:12:17.605823
10	คุณกนกวรรณ บุญมา	0820673384	1985-08-20	\N	\N	\N	\N	\N	2026-08-14 11:12:17.606387
11	คุณเบญจมาศ สุขเจริญ	0683526352	1992-02-04	\N	\N	\N	\N	\N	2025-11-05 11:12:17.60682
12	คุณวิภาวดี สายสุวรรณ	0648723793	1966-12-23	\N	\N	\N	\N	\N	2026-07-24 11:12:17.607231
13	คุณชนิดา ทองดี	0692239135	1972-04-12	\N	แพ้น้ำหอมในแชมพู	\N	\N	2026-05-14 11:12:17.607592	2026-05-14 11:12:17.607592
14	คุณธิดารัตน์ บุญมา	0973065684	1987-05-12	\N	\N	\N	\N	\N	2025-11-30 11:12:17.608165
15	คุณอรอุมา พึ่งบุญ	0993236545	1966-07-27	\N	\N	\N	\N	2026-01-08 11:12:17.608858	2026-01-08 11:12:17.608858
16	คุณศิริพร สุขเจริญ	0971689372	1966-10-28	\N	หนังศีรษะแพ้ง่าย ห้ามใช้ออกซิเดนเกิน 6%	\N	\N	\N	2026-03-12 11:12:17.609272
17	คุณนภัสสร ใจดี	0932930567	1993-11-21	\N	\N	\N	\N	\N	2026-04-21 11:12:17.609731
18	คุณสมศรี พึ่งบุญ	0665890514	1996-08-07	\N	\N	\N	ไม่ชอบเป่าร้อน	2026-05-24 11:12:17.610308	2026-05-24 11:12:17.610308
19	คุณจิราพร พึ่งบุญ	0961374753	1966-01-04	\N	แพ้แอมโมเนีย แสบหนังศีรษะ	\N	\N	\N	2026-04-13 11:12:17.610729
20	คุณศิริพร เพชรรัตน์	0670172212	1988-04-26	\N	\N	\N	\N	\N	2026-03-08 11:12:17.611101
21	คุณอรอุมา รักสวย	0934974363	1970-05-13	\N	\N	\N	\N	2026-01-04 11:12:17.611434	2026-01-04 11:12:17.611434
22	คุณปิยะพงษ์ ทองดี	0648366140	1979-10-20	\N	\N	\N	\N	\N	2025-11-15 11:12:17.611816
23	คุณนภัสสร เพชรรัตน์	0624575312	1988-01-13	\N	แพ้ไทโอไกลโคเลต (น้ำยาดัด)	\N	\N	\N	2026-06-16 11:12:17.612308
24	คุณวรรณา พึ่งบุญ	0664467045	1969-12-05	\N	\N	\N	\N	\N	2025-11-12 11:12:17.612744
25	คุณรัตนา อินทร์แก้ว	0830149129	1996-11-03	\N	\N	\N	\N	\N	2026-03-21 11:12:17.613089
26	คุณสุดารัตน์ ชัยมงคล	0678573374	1995-03-14	\N	\N	\N	\N	\N	2026-09-10 11:12:17.613445
27	คุณธนพร บุญมา	0881420615	1992-02-23	\N	\N	\N	\N	2026-05-30 11:12:17.613783	2026-05-30 11:12:17.613783
28	คุณสุดารัตน์ พึ่งบุญ	0885692460	1975-05-21	\N	\N	\N	\N	\N	2025-11-15 11:12:17.614135
29	คุณชนิดา วงศ์ทอง	0887667938	1972-12-23	\N	\N	\N	มาช่วงเย็นหลังเลิกงาน	\N	2026-05-28 11:12:17.614464
30	คุณอนุชา วงศ์ทอง	0872398928	1968-04-25	\N	\N	\N	ไม่ชอบเป่าร้อน	2026-09-01 11:12:17.614829	2026-09-01 11:12:17.614829
31	คุณปาริชาติ ชัยมงคล	0625957587	1980-06-15	\N	\N	\N	ชอบโทนน้ำตาล	\N	2026-05-01 11:12:17.615433
32	คุณรัตนา พึ่งบุญ	0631101757	1980-04-27	\N	\N	\N	\N	\N	2026-03-11 11:12:17.615992
33	คุณภัทรา รักสวย	0928583871	1995-01-20	\N	\N	\N	\N	\N	2026-01-25 11:12:17.619333
34	คุณมาลี ทองดี	0621436338	1970-04-07	\N	แพ้ PPD ในสีย้อมผม มีผื่นแดง	\N	\N	\N	2026-06-28 11:12:17.620075
35	คุณภัทรา อินทร์แก้ว	0984706402	1980-04-17	\N	\N	\N	\N	\N	2026-08-23 11:12:17.6206
36	คุณกิตติพัฒน์ ประเสริฐ	0899385942	1981-07-24	\N	\N	\N	\N	\N	2025-12-10 11:12:17.621133
37	คุณปาริชาติ แก้วมณี	0859197336	1977-02-20	\N	\N	\N	\N	\N	2026-04-14 11:12:17.621628
38	คุณศิริพร อินทร์แก้ว	0882871608	1981-11-20	\N	\N	\N	\N	2026-09-10 11:12:17.622182	2026-09-10 11:12:17.622182
39	คุณกิตติพัฒน์ ทองดี	0876509512	1972-08-20	\N	แพ้ PPD ในสีย้อมผม มีผื่นแดง	\N	\N	\N	2026-02-09 11:12:17.622627
40	คุณปวีณา ชัยมงคล	0944492097	2004-03-26	\N	\N	\N	\N	\N	2026-07-23 11:12:17.62321
41	คุณมาลี รักสวย	0636745598	1991-01-25	\N	\N	\N	\N	2025-12-06 11:12:17.62359	2025-12-06 11:12:17.62359
42	คุณวรรณา ศรีสุข	0621683126	1981-11-09	\N	\N	\N	\N	2026-03-29 11:12:17.624067	2026-03-29 11:12:17.624067
43	คุณรัตนา เพชรรัตน์	0881649191	1970-08-12	\N	\N	\N	ลูกค้า VIP	\N	2026-01-22 11:12:17.624532
44	คุณกมลชนก แก้วมณี	0816349774	1987-01-25	\N	แพ้ไทโอไกลโคเลต (น้ำยาดัด)	\N	\N	\N	2025-12-13 11:12:17.624942
45	คุณภัทรา มั่นคง	0861507337	1970-09-13	\N	\N	\N	\N	\N	2026-04-04 11:12:17.625351
46	คุณวรรณา สายสุวรรณ	0638107415	1968-11-18	\N	\N	\N	\N	\N	2026-01-23 11:12:17.625945
47	คุณสุดารัตน์ เพชรรัตน์	0677504020	1978-05-10	\N	\N	\N	\N	2026-05-06 11:12:17.626408	2026-05-06 11:12:17.626408
48	คุณลลิตา แก้วมณี	0941465534	1987-07-09	\N	\N	\N	\N	2026-05-05 11:12:17.626793	2026-05-05 11:12:17.626793
49	คุณณัฐธิดา เพชรรัตน์	0866916873	2004-11-18	\N	\N	\N	\N	\N	2026-06-10 11:12:17.62722
50	คุณสุภาวดี ใจดี	0931761686	1988-08-04	\N	\N	\N	มาช่วงเย็นหลังเลิกงาน	2025-11-29 11:12:17.627575	2025-11-29 11:12:17.627575
51	คุณธนพร รักสวย	0631218251	2001-09-13	\N	\N	\N	ไม่ชอบเป่าร้อน	2026-09-20 11:12:17.627931	2026-09-20 11:12:17.627931
52	คุณชนิดา อินทร์แก้ว	0692079240	2004-07-18	\N	\N	\N	\N	\N	2026-06-04 11:12:17.628322
53	คุณเบญจมาศ ใจดี	0850629754	1975-10-21	\N	แพ้น้ำหอมในแชมพู	\N	\N	\N	2026-05-12 11:12:17.628739
54	คุณธนพร อินทร์แก้ว	0957587430	1986-10-10	\N	\N	\N	\N	\N	2026-02-06 11:12:17.629093
55	คุณอรอุมา ศรีสุข	0942631392	1996-12-05	\N	\N	\N	\N	\N	2026-04-23 11:12:17.629417
56	คุณณัฐธิดา สุขเจริญ	0620869106	1978-07-15	\N	\N	\N	\N	\N	2026-04-25 11:12:17.629807
57	คุณปิยะพงษ์ สุขเจริญ	0976458046	1978-05-17	\N	\N	\N	\N	\N	2025-11-28 11:12:17.630406
58	คุณอนุชา บุญมา	0912626637	1971-04-06	\N	\N	\N	ชอบคุยเยอะ	2026-07-07 11:12:17.630791	2026-07-07 11:12:17.630791
59	คุณปิยะพงษ์ อินทร์แก้ว	0655539049	1977-08-23	\N	\N	\N	\N	\N	2026-02-19 11:12:17.631204
60	คุณชนิดา ทองดี	0939605598	1986-05-15	\N	\N	\N	\N	2026-02-03 11:12:17.631557	2026-02-03 11:12:17.631557
61	คุณธิดารัตน์ มั่นคง	0995115147	1975-04-07	\N	\N	\N	\N	\N	2026-02-12 11:12:17.631894
62	คุณณัฐธิดา วงศ์ทอง	0635311238	1987-10-27	\N	\N	\N	\N	2025-11-30 11:12:17.63256	2025-11-30 11:12:17.63256
63	คุณปวีณา พึ่งบุญ	0613575917	1998-06-21	\N	\N	\N	ชอบโทนน้ำตาล	2026-10-10 11:12:17.633075	2026-10-10 11:12:17.633075
\.


--
-- Data for Name: inventory_logs; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inventory_logs (log_id, product_id, transaction_type, quantity, stock_after, order_id, history_id, po_id, preset_id, session_id, note, created_by, created_at) FROM stdin;
1	3	USAGE	-8.00	8992.00	1	1	\N	7	1	ใช้ใน สระไดร์	5	2026-11-06 10:22:00
2	15	USAGE	-2.00	598.00	1	1	\N	7	1	ใช้ใน สระไดร์	5	2026-11-06 10:22:00
3	5	USAGE	-30.00	1370.00	1	2	\N	2	1	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-06 10:22:00
4	6	USAGE	-20.00	3980.00	1	2	\N	2	1	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-06 10:22:00
5	7	USAGE	-10.00	400.00	1	2	\N	2	1	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-06 10:22:00
6	5	USAGE	-30.00	1340.00	2	3	\N	2	2	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-06 11:36:00
7	6	USAGE	-20.00	3960.00	2	3	\N	2	2	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-06 11:36:00
8	7	USAGE	-10.00	390.00	2	3	\N	2	2	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-06 11:36:00
9	3	USAGE	-8.00	8984.00	2	4	\N	7	2	ใช้ใน สระไดร์	2	2026-11-06 11:36:00
10	15	USAGE	-2.00	596.00	2	4	\N	7	2	ใช้ใน สระไดร์	2	2026-11-06 11:36:00
11	8	USAGE	-25.00	305.00	3	5	\N	3	3	ใช้ใน Preset C — ดัดธรรมชาติ	6	2026-11-06 12:57:00
12	9	USAGE	-15.00	885.00	3	5	\N	3	3	ใช้ใน Preset C — ดัดธรรมชาติ	6	2026-11-06 12:57:00
13	10	USAGE	-5.00	105.00	3	5	\N	3	3	ใช้ใน Preset C — ดัดธรรมชาติ	6	2026-11-06 12:57:00
14	14	USAGE	-1.00	9.00	3	\N	\N	\N	3	ขายหน้าร้าน	6	2026-11-06 12:57:00
15	3	USAGE	-8.00	8976.00	4	6	\N	7	4	ใช้ใน สระไดร์	5	2026-11-06 14:09:00
16	15	USAGE	-2.00	594.00	4	6	\N	7	4	ใช้ใน สระไดร์	5	2026-11-06 14:09:00
17	4	USAGE	-1.00	61.00	4	\N	\N	\N	4	ขายหน้าร้าน	5	2026-11-06 14:09:00
18	1	USAGE	-10.00	890.00	5	7	\N	1	5	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-06 15:18:00
19	2	USAGE	-15.00	5985.00	5	7	\N	1	5	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-06 15:18:00
20	3	USAGE	-5.00	8971.00	5	7	\N	1	5	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-06 15:18:00
21	4	USAGE	-1.00	60.00	5	7	\N	1	5	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-06 15:18:00
22	13	USAGE	-1.00	5.00	5	\N	\N	\N	5	ขายหน้าร้าน	2	2026-11-06 15:18:00
23	1	PURCHASE	300.00	1190.00	\N	\N	1	\N	\N	รับของตาม PO-20261206-B9SY	3	2026-11-06 04:12:18.237
24	5	PURCHASE	500.00	1840.00	\N	\N	1	\N	\N	รับของตาม PO-20261206-B9SY	3	2026-11-06 04:12:18.237
25	8	USAGE	-25.00	280.00	6	8	\N	3	6	ใช้ใน Preset C — ดัดธรรมชาติ	2	2026-11-07 10:24:00
26	9	USAGE	-15.00	870.00	6	8	\N	3	6	ใช้ใน Preset C — ดัดธรรมชาติ	2	2026-11-07 10:24:00
27	10	USAGE	-5.00	100.00	6	8	\N	3	6	ใช้ใน Preset C — ดัดธรรมชาติ	2	2026-11-07 10:24:00
28	1	USAGE	-10.00	1180.00	6	9	\N	1	6	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-07 10:24:00
29	2	USAGE	-15.00	5970.00	6	9	\N	1	6	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-07 10:24:00
30	3	USAGE	-5.00	8966.00	6	9	\N	1	6	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-07 10:24:00
31	4	USAGE	-1.00	59.00	6	9	\N	1	6	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-07 10:24:00
32	2	USAGE	-30.00	5940.00	7	10	\N	6	7	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-07 11:57:00
33	3	USAGE	-5.00	8961.00	7	10	\N	6	7	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-07 11:57:00
34	12	USAGE	-30.00	850.00	7	10	\N	6	7	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-07 11:57:00
35	3	USAGE	-8.00	8953.00	7	11	\N	7	7	ใช้ใน สระไดร์	6	2026-11-07 11:57:00
36	15	USAGE	-2.00	592.00	7	11	\N	7	7	ใช้ใน สระไดร์	6	2026-11-07 11:57:00
37	4	USAGE	-1.00	58.00	7	\N	\N	\N	7	ขายหน้าร้าน	6	2026-11-07 11:57:00
38	5	USAGE	-30.00	1810.00	8	12	\N	2	8	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-07 12:57:00
39	6	USAGE	-20.00	3940.00	8	12	\N	2	8	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-07 12:57:00
40	7	USAGE	-10.00	380.00	8	12	\N	2	8	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-07 12:57:00
41	3	USAGE	-5.00	8948.00	9	13	\N	4	9	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-07 14:30:00
42	4	USAGE	-1.00	57.00	9	13	\N	4	9	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-07 14:30:00
43	3	USAGE	-8.00	8940.00	10	14	\N	7	10	ใช้ใน สระไดร์	4	2026-11-07 15:27:00
44	15	USAGE	-2.00	590.00	10	14	\N	7	10	ใช้ใน สระไดร์	4	2026-11-07 15:27:00
45	3	USAGE	-5.00	8935.00	11	15	\N	4	11	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-07 16:43:00
46	4	USAGE	-1.00	56.00	11	15	\N	4	11	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-07 16:43:00
47	3	USAGE	-8.00	8927.00	12	16	\N	7	12	ใช้ใน สระไดร์	4	2026-11-07 17:57:00
48	15	USAGE	-2.00	588.00	12	16	\N	7	12	ใช้ใน สระไดร์	4	2026-11-07 17:57:00
49	3	USAGE	-8.00	8919.00	13	17	\N	7	13	ใช้ใน สระไดร์	5	2026-11-07 19:12:00
50	15	USAGE	-2.00	586.00	13	17	\N	7	13	ใช้ใน สระไดร์	5	2026-11-07 19:12:00
51	2	USAGE	-30.00	5910.00	14	18	\N	6	14	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-07 20:25:00
52	3	USAGE	-5.00	8914.00	14	18	\N	6	14	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-07 20:25:00
317	3	USAGE	-8.00	8519.00	89	109	\N	7	89	ใช้ใน สระไดร์	2	2026-11-24 14:18:00
318	15	USAGE	-2.00	528.00	89	109	\N	7	89	ใช้ใน สระไดร์	2	2026-11-24 14:18:00
53	12	USAGE	-30.00	820.00	14	18	\N	6	14	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-07 20:25:00
54	4	USAGE	-1.00	55.00	14	\N	\N	\N	14	ขายหน้าร้าน	5	2026-11-07 20:25:00
55	3	USAGE	-5.00	8909.00	15	19	\N	4	15	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-08 10:23:00
56	4	USAGE	-1.00	54.00	15	19	\N	4	15	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-08 10:23:00
57	1	USAGE	-10.00	1170.00	16	20	\N	1	16	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-08 11:48:00
58	2	USAGE	-15.00	5895.00	16	20	\N	1	16	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-08 11:48:00
59	3	USAGE	-5.00	8904.00	16	20	\N	1	16	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-08 11:48:00
60	4	USAGE	-1.00	53.00	16	20	\N	1	16	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-08 11:48:00
61	5	USAGE	-30.00	1780.00	16	21	\N	2	16	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-08 11:48:00
62	6	USAGE	-20.00	3920.00	16	21	\N	2	16	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-08 11:48:00
63	7	USAGE	-10.00	370.00	16	21	\N	2	16	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-08 11:48:00
64	3	USAGE	-8.00	8896.00	17	22	\N	7	17	ใช้ใน สระไดร์	3	2026-11-08 12:46:00
65	15	USAGE	-2.00	584.00	17	22	\N	7	17	ใช้ใน สระไดร์	3	2026-11-08 12:46:00
66	3	USAGE	-5.00	8891.00	18	23	\N	4	18	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-08 14:28:00
67	4	USAGE	-1.00	52.00	18	23	\N	4	18	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-08 14:28:00
68	13	USAGE	-1.00	4.00	18	\N	\N	\N	18	ขายหน้าร้าน	2	2026-11-08 14:28:00
69	8	USAGE	-25.00	255.00	19	24	\N	3	19	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-08 15:30:00
70	9	USAGE	-15.00	855.00	19	24	\N	3	19	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-08 15:30:00
71	10	USAGE	-5.00	95.00	19	24	\N	3	19	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-08 15:30:00
72	2	USAGE	-30.00	5865.00	20	25	\N	6	20	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-08 16:49:00
73	3	USAGE	-5.00	8886.00	20	25	\N	6	20	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-08 16:49:00
74	12	USAGE	-30.00	790.00	20	25	\N	6	20	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-08 16:49:00
75	3	USAGE	-8.00	8878.00	20	26	\N	7	20	ใช้ใน สระไดร์	5	2026-11-08 16:49:00
76	15	USAGE	-2.00	582.00	20	26	\N	7	20	ใช้ใน สระไดร์	5	2026-11-08 16:49:00
77	2	USAGE	-40.00	5825.00	21	27	\N	5	21	ใช้ใน Preset D — ไฮไลท์	4	2026-11-08 18:01:00
78	11	USAGE	-40.00	2360.00	21	27	\N	5	21	ใช้ใน Preset D — ไฮไลท์	4	2026-11-08 18:01:00
79	15	USAGE	-3.00	579.00	21	27	\N	5	21	ใช้ใน Preset D — ไฮไลท์	4	2026-11-08 18:01:00
80	16	USAGE	-20.00	1180.00	21	27	\N	5	21	ใช้ใน Preset D — ไฮไลท์	4	2026-11-08 18:01:00
81	2	USAGE	-30.00	5795.00	22	28	\N	6	22	ใช้ใน Preset E — ปิดผมขาว	4	2026-11-09 10:45:00
82	3	USAGE	-5.00	8873.00	22	28	\N	6	22	ใช้ใน Preset E — ปิดผมขาว	4	2026-11-09 10:45:00
83	12	USAGE	-30.00	760.00	22	28	\N	6	22	ใช้ใน Preset E — ปิดผมขาว	4	2026-11-09 10:45:00
84	3	USAGE	-5.00	8868.00	23	29	\N	4	23	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-09 11:44:00
85	4	USAGE	-1.00	51.00	23	29	\N	4	23	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-09 11:44:00
86	3	USAGE	-5.00	8863.00	24	30	\N	4	24	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-09 13:10:00
87	4	USAGE	-1.00	50.00	24	30	\N	4	24	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-09 13:10:00
88	5	USAGE	-30.00	1750.00	25	31	\N	2	25	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-09 14:21:00
89	6	USAGE	-20.00	3900.00	25	31	\N	2	25	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-09 14:21:00
90	7	USAGE	-10.00	360.00	25	31	\N	2	25	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-09 14:21:00
91	5	USAGE	-30.00	1720.00	26	32	\N	2	26	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-10 10:21:00
92	6	USAGE	-20.00	3880.00	26	32	\N	2	26	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-10 10:21:00
93	7	USAGE	-10.00	350.00	26	32	\N	2	26	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-10 10:21:00
94	2	USAGE	-30.00	5765.00	27	33	\N	6	27	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-10 11:49:00
95	3	USAGE	-5.00	8858.00	27	33	\N	6	27	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-10 11:49:00
96	12	USAGE	-30.00	730.00	27	33	\N	6	27	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-10 11:49:00
97	3	USAGE	-8.00	8850.00	28	34	\N	7	28	ใช้ใน สระไดร์	5	2026-11-10 13:14:00
98	15	USAGE	-2.00	577.00	28	34	\N	7	28	ใช้ใน สระไดร์	5	2026-11-10 13:14:00
99	14	USAGE	-1.00	8.00	28	\N	\N	\N	28	ขายหน้าร้าน	5	2026-11-10 13:14:00
100	3	USAGE	-5.00	8845.00	29	35	\N	4	29	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-10 14:02:00
101	4	USAGE	-1.00	49.00	29	35	\N	4	29	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-10 14:02:00
102	1	USAGE	-10.00	1160.00	29	36	\N	1	29	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-10 14:02:00
103	2	USAGE	-15.00	5750.00	29	36	\N	1	29	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-10 14:02:00
104	3	USAGE	-5.00	8840.00	29	36	\N	1	29	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-10 14:02:00
105	4	USAGE	-1.00	48.00	29	36	\N	1	29	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-10 14:02:00
106	2	USAGE	-30.00	5720.00	30	37	\N	6	30	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-12 10:30:00
107	3	USAGE	-5.00	8835.00	30	37	\N	6	30	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-12 10:30:00
108	12	USAGE	-30.00	700.00	30	37	\N	6	30	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-12 10:30:00
109	3	USAGE	-5.00	8830.00	31	38	\N	4	31	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-12 11:54:00
110	4	USAGE	-1.00	47.00	31	38	\N	4	31	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-12 11:54:00
111	3	USAGE	-5.00	8825.00	32	39	\N	4	32	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-12 13:00:00
112	4	USAGE	-1.00	46.00	32	39	\N	4	32	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-12 13:00:00
113	3	USAGE	-5.00	8820.00	33	40	\N	4	33	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-12 14:29:00
114	4	USAGE	-1.00	45.00	33	40	\N	4	33	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-12 14:29:00
115	3	USAGE	-8.00	8812.00	33	41	\N	7	33	ใช้ใน สระไดร์	3	2026-11-12 14:29:00
116	15	USAGE	-2.00	575.00	33	41	\N	7	33	ใช้ใน สระไดร์	3	2026-11-12 14:29:00
117	1	USAGE	-10.00	1150.00	34	42	\N	1	34	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-12 15:29:00
118	2	USAGE	-15.00	5705.00	34	42	\N	1	34	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-12 15:29:00
119	3	USAGE	-5.00	8807.00	34	42	\N	1	34	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-12 15:29:00
120	4	USAGE	-1.00	44.00	34	42	\N	1	34	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-12 15:29:00
121	8	USAGE	-25.00	230.00	35	43	\N	3	35	ใช้ใน Preset C — ดัดธรรมชาติ	6	2026-11-13 10:19:00
122	9	USAGE	-15.00	840.00	35	43	\N	3	35	ใช้ใน Preset C — ดัดธรรมชาติ	6	2026-11-13 10:19:00
123	10	USAGE	-5.00	90.00	35	43	\N	3	35	ใช้ใน Preset C — ดัดธรรมชาติ	6	2026-11-13 10:19:00
124	3	USAGE	-8.00	8799.00	36	44	\N	7	36	ใช้ใน สระไดร์	4	2026-11-13 11:33:00
125	15	USAGE	-2.00	573.00	36	44	\N	7	36	ใช้ใน สระไดร์	4	2026-11-13 11:33:00
126	14	USAGE	-1.00	7.00	36	\N	\N	\N	36	ขายหน้าร้าน	4	2026-11-13 11:33:00
127	1	USAGE	-10.00	1140.00	37	45	\N	1	37	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-13 13:12:00
128	2	USAGE	-15.00	5690.00	37	45	\N	1	37	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-13 13:12:00
129	3	USAGE	-5.00	8794.00	37	45	\N	1	37	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-13 13:12:00
130	4	USAGE	-1.00	43.00	37	45	\N	1	37	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-13 13:12:00
131	2	USAGE	-30.00	5660.00	38	46	\N	6	38	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-13 14:22:00
132	3	USAGE	-5.00	8789.00	38	46	\N	6	38	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-13 14:22:00
133	12	USAGE	-30.00	670.00	38	46	\N	6	38	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-13 14:22:00
134	3	USAGE	-5.00	8784.00	39	47	\N	4	39	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-14 10:42:00
135	4	USAGE	-1.00	42.00	39	47	\N	4	39	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-14 10:42:00
136	3	USAGE	-5.00	8779.00	40	48	\N	4	40	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-14 11:54:00
137	4	USAGE	-1.00	41.00	40	48	\N	4	40	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-14 11:54:00
138	13	USAGE	-1.00	3.00	40	\N	\N	\N	40	ขายหน้าร้าน	6	2026-11-14 11:54:00
139	2	USAGE	-30.00	5630.00	41	49	\N	6	41	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-14 12:54:00
140	3	USAGE	-5.00	8774.00	41	49	\N	6	41	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-14 12:54:00
141	12	USAGE	-30.00	640.00	41	49	\N	6	41	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-14 12:54:00
142	5	USAGE	-30.00	1690.00	42	50	\N	2	42	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-14 14:23:00
143	6	USAGE	-20.00	3860.00	42	50	\N	2	42	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-14 14:23:00
144	7	USAGE	-10.00	340.00	42	50	\N	2	42	ใช้ใน Preset B — ยืดเคราติน	5	2026-11-14 14:23:00
145	3	USAGE	-5.00	8769.00	43	51	\N	4	43	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-11-14 15:37:00
146	4	USAGE	-1.00	40.00	43	51	\N	4	43	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-11-14 15:37:00
147	5	USAGE	-30.00	1660.00	44	52	\N	2	44	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-14 16:49:00
148	6	USAGE	-20.00	3840.00	44	52	\N	2	44	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-14 16:49:00
149	7	USAGE	-10.00	330.00	44	52	\N	2	44	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-14 16:49:00
150	2	USAGE	-30.00	5600.00	45	53	\N	6	45	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-15 10:18:00
151	3	USAGE	-5.00	8764.00	45	53	\N	6	45	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-15 10:18:00
152	12	USAGE	-30.00	610.00	45	53	\N	6	45	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-15 10:18:00
153	13	USAGE	-1.00	2.00	45	\N	\N	\N	45	ขายหน้าร้าน	6	2026-11-15 10:18:00
154	3	USAGE	-8.00	8756.00	46	54	\N	7	46	ใช้ใน สระไดร์	5	2026-11-15 11:56:00
155	15	USAGE	-2.00	571.00	46	54	\N	7	46	ใช้ใน สระไดร์	5	2026-11-15 11:56:00
156	2	USAGE	-30.00	5570.00	46	55	\N	6	46	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-15 11:56:00
157	3	USAGE	-5.00	8751.00	46	55	\N	6	46	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-15 11:56:00
158	12	USAGE	-30.00	580.00	46	55	\N	6	46	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-15 11:56:00
159	2	USAGE	-30.00	5540.00	47	56	\N	6	47	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-15 13:08:00
160	3	USAGE	-5.00	8746.00	47	56	\N	6	47	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-15 13:08:00
161	12	USAGE	-30.00	550.00	47	56	\N	6	47	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-15 13:08:00
162	3	USAGE	-8.00	8738.00	48	57	\N	7	48	ใช้ใน สระไดร์	5	2026-11-15 14:14:00
163	15	USAGE	-2.00	569.00	48	57	\N	7	48	ใช้ใน สระไดร์	5	2026-11-15 14:14:00
164	3	USAGE	-8.00	8730.00	48	58	\N	7	48	ใช้ใน สระไดร์	5	2026-11-15 14:14:00
165	15	USAGE	-2.00	567.00	48	58	\N	7	48	ใช้ใน สระไดร์	5	2026-11-15 14:14:00
166	4	USAGE	-1.00	39.00	48	\N	\N	\N	48	ขายหน้าร้าน	5	2026-11-15 14:14:00
167	1	USAGE	-10.00	1130.00	49	59	\N	1	49	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-15 15:30:00
168	2	USAGE	-15.00	5525.00	49	59	\N	1	49	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-15 15:30:00
169	3	USAGE	-5.00	8725.00	49	59	\N	1	49	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-15 15:30:00
170	4	USAGE	-1.00	38.00	49	59	\N	1	49	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-15 15:30:00
171	2	USAGE	-40.00	5485.00	50	60	\N	5	50	ใช้ใน Preset D — ไฮไลท์	3	2026-11-15 16:51:00
172	11	USAGE	-40.00	2320.00	50	60	\N	5	50	ใช้ใน Preset D — ไฮไลท์	3	2026-11-15 16:51:00
173	15	USAGE	-3.00	564.00	50	60	\N	5	50	ใช้ใน Preset D — ไฮไลท์	3	2026-11-15 16:51:00
174	16	USAGE	-20.00	1160.00	50	60	\N	5	50	ใช้ใน Preset D — ไฮไลท์	3	2026-11-15 16:51:00
175	1	USAGE	-10.00	1120.00	51	61	\N	1	51	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-16 10:31:00
176	2	USAGE	-15.00	5470.00	51	61	\N	1	51	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-16 10:31:00
177	3	USAGE	-5.00	8720.00	51	61	\N	1	51	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-16 10:31:00
178	4	USAGE	-1.00	37.00	51	61	\N	1	51	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-16 10:31:00
179	2	USAGE	-40.00	5430.00	52	62	\N	5	52	ใช้ใน Preset D — ไฮไลท์	3	2026-11-16 11:52:00
180	11	USAGE	-40.00	2280.00	52	62	\N	5	52	ใช้ใน Preset D — ไฮไลท์	3	2026-11-16 11:52:00
181	15	USAGE	-3.00	561.00	52	62	\N	5	52	ใช้ใน Preset D — ไฮไลท์	3	2026-11-16 11:52:00
182	16	USAGE	-20.00	1140.00	52	62	\N	5	52	ใช้ใน Preset D — ไฮไลท์	3	2026-11-16 11:52:00
183	3	USAGE	-8.00	8712.00	53	63	\N	7	53	ใช้ใน สระไดร์	4	2026-11-16 12:53:00
184	15	USAGE	-2.00	559.00	53	63	\N	7	53	ใช้ใน สระไดร์	4	2026-11-16 12:53:00
185	2	USAGE	-40.00	5390.00	54	64	\N	5	54	ใช้ใน Preset D — ไฮไลท์	5	2026-11-16 14:10:00
186	11	USAGE	-40.00	2240.00	54	64	\N	5	54	ใช้ใน Preset D — ไฮไลท์	5	2026-11-16 14:10:00
187	15	USAGE	-3.00	556.00	54	64	\N	5	54	ใช้ใน Preset D — ไฮไลท์	5	2026-11-16 14:10:00
188	16	USAGE	-20.00	1120.00	54	64	\N	5	54	ใช้ใน Preset D — ไฮไลท์	5	2026-11-16 14:10:00
189	1	PURCHASE	300.00	1420.00	\N	\N	2	\N	\N	รับของตาม PO-20261206-MPA5	3	2026-11-16 04:12:18.237
190	5	PURCHASE	500.00	2160.00	\N	\N	2	\N	\N	รับของตาม PO-20261206-MPA5	3	2026-11-16 04:12:18.237
191	1	USAGE	-10.00	1410.00	55	65	\N	1	55	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-17 10:29:00
192	2	USAGE	-15.00	5375.00	55	65	\N	1	55	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-17 10:29:00
193	3	USAGE	-5.00	8707.00	55	65	\N	1	55	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-17 10:29:00
194	4	USAGE	-1.00	36.00	55	65	\N	1	55	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-17 10:29:00
195	1	USAGE	-10.00	1400.00	56	66	\N	1	56	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-17 11:37:00
196	2	USAGE	-15.00	5360.00	56	66	\N	1	56	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-17 11:37:00
197	3	USAGE	-5.00	8702.00	56	66	\N	1	56	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-17 11:37:00
198	4	USAGE	-1.00	35.00	56	66	\N	1	56	ใช้ใน Preset A — ทำสีแฟชั่น	5	2026-11-17 11:37:00
199	8	USAGE	-25.00	205.00	57	67	\N	3	57	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-17 12:57:00
200	9	USAGE	-15.00	825.00	57	67	\N	3	57	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-17 12:57:00
201	10	USAGE	-5.00	85.00	57	67	\N	3	57	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-17 12:57:00
202	8	USAGE	-25.00	180.00	57	68	\N	3	57	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-17 12:57:00
203	9	USAGE	-15.00	810.00	57	68	\N	3	57	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-17 12:57:00
204	10	USAGE	-5.00	80.00	57	68	\N	3	57	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-17 12:57:00
205	2	USAGE	-30.00	5330.00	58	69	\N	6	58	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-17 14:13:00
206	3	USAGE	-5.00	8697.00	58	69	\N	6	58	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-17 14:13:00
207	12	USAGE	-30.00	520.00	58	69	\N	6	58	ใช้ใน Preset E — ปิดผมขาว	5	2026-11-17 14:13:00
208	3	USAGE	-5.00	8692.00	59	70	\N	4	59	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-19 10:43:00
209	4	USAGE	-1.00	34.00	59	70	\N	4	59	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-19 10:43:00
210	5	USAGE	-30.00	2130.00	60	71	\N	2	60	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-19 11:57:00
211	6	USAGE	-20.00	3820.00	60	71	\N	2	60	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-19 11:57:00
212	7	USAGE	-10.00	320.00	60	71	\N	2	60	ใช้ใน Preset B — ยืดเคราติน	4	2026-11-19 11:57:00
213	5	USAGE	-30.00	2100.00	61	72	\N	2	61	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-19 13:04:00
214	6	USAGE	-20.00	3800.00	61	72	\N	2	61	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-19 13:04:00
215	7	USAGE	-10.00	310.00	61	72	\N	2	61	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-19 13:04:00
216	3	USAGE	-8.00	8684.00	61	73	\N	7	61	ใช้ใน สระไดร์	2	2026-11-19 13:04:00
217	15	USAGE	-2.00	554.00	61	73	\N	7	61	ใช้ใน สระไดร์	2	2026-11-19 13:04:00
218	3	USAGE	-8.00	8676.00	62	74	\N	7	62	ใช้ใน สระไดร์	4	2026-11-20 10:33:00
219	15	USAGE	-2.00	552.00	62	74	\N	7	62	ใช้ใน สระไดร์	4	2026-11-20 10:33:00
220	3	USAGE	-8.00	8668.00	63	75	\N	7	63	ใช้ใน สระไดร์	4	2026-11-20 11:46:00
221	15	USAGE	-2.00	550.00	63	75	\N	7	63	ใช้ใน สระไดร์	4	2026-11-20 11:46:00
222	3	USAGE	-8.00	8660.00	64	76	\N	7	64	ใช้ใน สระไดร์	6	2026-11-20 12:50:00
223	15	USAGE	-2.00	548.00	64	76	\N	7	64	ใช้ใน สระไดร์	6	2026-11-20 12:50:00
224	3	USAGE	-8.00	8652.00	65	77	\N	7	65	ใช้ใน สระไดร์	2	2026-11-20 14:26:00
225	15	USAGE	-2.00	546.00	65	77	\N	7	65	ใช้ใน สระไดร์	2	2026-11-20 14:26:00
226	2	USAGE	-30.00	5300.00	65	78	\N	6	65	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-20 14:26:00
227	3	USAGE	-5.00	8647.00	65	78	\N	6	65	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-20 14:26:00
228	12	USAGE	-30.00	490.00	65	78	\N	6	65	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-20 14:26:00
229	2	USAGE	-30.00	5270.00	66	79	\N	6	66	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-20 15:30:00
230	3	USAGE	-5.00	8642.00	66	79	\N	6	66	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-20 15:30:00
231	12	USAGE	-30.00	460.00	66	79	\N	6	66	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-20 15:30:00
232	2	USAGE	-30.00	5240.00	66	80	\N	6	66	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-20 15:30:00
233	3	USAGE	-5.00	8637.00	66	80	\N	6	66	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-20 15:30:00
234	12	USAGE	-30.00	430.00	66	80	\N	6	66	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-20 15:30:00
235	2	USAGE	-30.00	5210.00	67	81	\N	6	67	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-21 10:17:00
236	3	USAGE	-5.00	8632.00	67	81	\N	6	67	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-21 10:17:00
237	12	USAGE	-30.00	400.00	67	81	\N	6	67	ใช้ใน Preset E — ปิดผมขาว	6	2026-11-21 10:17:00
238	2	USAGE	-30.00	5180.00	68	82	\N	6	68	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-21 11:32:00
239	3	USAGE	-5.00	8627.00	68	82	\N	6	68	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-21 11:32:00
240	12	USAGE	-30.00	370.00	68	82	\N	6	68	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-21 11:32:00
241	1	USAGE	-10.00	1390.00	68	83	\N	1	68	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-21 11:32:00
242	2	USAGE	-15.00	5165.00	68	83	\N	1	68	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-21 11:32:00
243	3	USAGE	-5.00	8622.00	68	83	\N	1	68	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-21 11:32:00
244	4	USAGE	-1.00	33.00	68	83	\N	1	68	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-21 11:32:00
245	3	USAGE	-5.00	8617.00	69	84	\N	4	69	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-21 12:45:00
246	4	USAGE	-1.00	32.00	69	84	\N	4	69	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-21 12:45:00
247	3	USAGE	-5.00	8612.00	69	85	\N	4	69	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-21 12:45:00
248	4	USAGE	-1.00	31.00	69	85	\N	4	69	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-21 12:45:00
249	3	USAGE	-5.00	8607.00	70	86	\N	4	70	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-21 14:07:00
250	4	USAGE	-1.00	30.00	70	86	\N	4	70	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-21 14:07:00
251	3	USAGE	-8.00	8599.00	71	87	\N	7	71	ใช้ใน สระไดร์	4	2026-11-21 15:35:00
252	15	USAGE	-2.00	544.00	71	87	\N	7	71	ใช้ใน สระไดร์	4	2026-11-21 15:35:00
253	1	USAGE	-10.00	1380.00	72	88	\N	1	72	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-21 16:56:00
254	2	USAGE	-15.00	5150.00	72	88	\N	1	72	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-21 16:56:00
255	3	USAGE	-5.00	8594.00	72	88	\N	1	72	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-21 16:56:00
256	4	USAGE	-1.00	29.00	72	88	\N	1	72	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-21 16:56:00
257	2	USAGE	-30.00	5120.00	73	89	\N	6	73	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-22 10:16:00
258	3	USAGE	-5.00	8589.00	73	89	\N	6	73	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-22 10:16:00
259	12	USAGE	-30.00	340.00	73	89	\N	6	73	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-22 10:16:00
260	2	USAGE	-40.00	5080.00	74	90	\N	5	74	ใช้ใน Preset D — ไฮไลท์	2	2026-11-22 11:53:00
261	11	USAGE	-40.00	2200.00	74	90	\N	5	74	ใช้ใน Preset D — ไฮไลท์	2	2026-11-22 11:53:00
262	15	USAGE	-3.00	541.00	74	90	\N	5	74	ใช้ใน Preset D — ไฮไลท์	2	2026-11-22 11:53:00
263	16	USAGE	-20.00	1100.00	74	90	\N	5	74	ใช้ใน Preset D — ไฮไลท์	2	2026-11-22 11:53:00
264	2	USAGE	-30.00	5050.00	75	91	\N	6	75	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-22 12:51:00
265	3	USAGE	-5.00	8584.00	75	91	\N	6	75	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-22 12:51:00
266	12	USAGE	-30.00	310.00	75	91	\N	6	75	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-22 12:51:00
267	2	USAGE	-30.00	5020.00	75	92	\N	6	75	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-22 12:51:00
268	3	USAGE	-5.00	8579.00	75	92	\N	6	75	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-22 12:51:00
269	12	USAGE	-30.00	280.00	75	92	\N	6	75	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-22 12:51:00
270	3	USAGE	-8.00	8571.00	76	93	\N	7	76	ใช้ใน สระไดร์	5	2026-11-22 14:15:00
271	15	USAGE	-2.00	539.00	76	93	\N	7	76	ใช้ใน สระไดร์	5	2026-11-22 14:15:00
272	5	USAGE	-30.00	2070.00	77	94	\N	2	77	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-22 15:17:00
273	6	USAGE	-20.00	3780.00	77	94	\N	2	77	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-22 15:17:00
274	7	USAGE	-10.00	300.00	77	94	\N	2	77	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-22 15:17:00
275	2	USAGE	-40.00	4980.00	78	95	\N	5	78	ใช้ใน Preset D — ไฮไลท์	3	2026-11-22 17:00:00
276	11	USAGE	-40.00	2160.00	78	95	\N	5	78	ใช้ใน Preset D — ไฮไลท์	3	2026-11-22 17:00:00
277	15	USAGE	-3.00	536.00	78	95	\N	5	78	ใช้ใน Preset D — ไฮไลท์	3	2026-11-22 17:00:00
278	16	USAGE	-20.00	1080.00	78	95	\N	5	78	ใช้ใน Preset D — ไฮไลท์	3	2026-11-22 17:00:00
279	8	USAGE	-25.00	155.00	79	96	\N	3	79	ใช้ใน Preset C — ดัดธรรมชาติ	3	2026-11-22 17:52:00
280	9	USAGE	-15.00	795.00	79	96	\N	3	79	ใช้ใน Preset C — ดัดธรรมชาติ	3	2026-11-22 17:52:00
281	10	USAGE	-5.00	75.00	79	96	\N	3	79	ใช้ใน Preset C — ดัดธรรมชาติ	3	2026-11-22 17:52:00
282	3	USAGE	-8.00	8563.00	79	97	\N	7	79	ใช้ใน สระไดร์	3	2026-11-22 17:52:00
283	15	USAGE	-2.00	534.00	79	97	\N	7	79	ใช้ใน สระไดร์	3	2026-11-22 17:52:00
284	5	USAGE	-30.00	2040.00	80	98	\N	2	80	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-23 10:29:00
285	6	USAGE	-20.00	3760.00	80	98	\N	2	80	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-23 10:29:00
286	7	USAGE	-10.00	290.00	80	98	\N	2	80	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-23 10:29:00
287	1	USAGE	-10.00	1370.00	81	99	\N	1	81	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-23 11:55:00
288	2	USAGE	-15.00	4965.00	81	99	\N	1	81	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-23 11:55:00
289	3	USAGE	-5.00	8558.00	81	99	\N	1	81	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-23 11:55:00
290	4	USAGE	-1.00	28.00	81	99	\N	1	81	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-23 11:55:00
291	5	USAGE	-30.00	2010.00	81	100	\N	2	81	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-23 11:55:00
292	6	USAGE	-20.00	3740.00	81	100	\N	2	81	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-23 11:55:00
293	7	USAGE	-10.00	280.00	81	100	\N	2	81	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-23 11:55:00
294	4	USAGE	-1.00	27.00	81	\N	\N	\N	81	ขายหน้าร้าน	3	2026-11-23 11:55:00
295	2	USAGE	-30.00	4935.00	82	101	\N	6	82	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-23 13:01:00
296	3	USAGE	-5.00	8553.00	82	101	\N	6	82	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-23 13:01:00
297	12	USAGE	-30.00	250.00	82	101	\N	6	82	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-23 13:01:00
298	2	USAGE	-30.00	4905.00	83	102	\N	6	83	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-23 14:01:00
299	3	USAGE	-5.00	8548.00	83	102	\N	6	83	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-23 14:01:00
300	12	USAGE	-30.00	220.00	83	102	\N	6	83	ใช้ใน Preset E — ปิดผมขาว	2	2026-11-23 14:01:00
301	5	USAGE	-30.00	1980.00	84	103	\N	2	84	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-23 15:22:00
302	6	USAGE	-20.00	3720.00	84	103	\N	2	84	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-23 15:22:00
303	7	USAGE	-10.00	270.00	84	103	\N	2	84	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-23 15:22:00
304	3	USAGE	-8.00	8540.00	85	104	\N	7	85	ใช้ใน สระไดร์	6	2026-11-23 16:54:00
305	15	USAGE	-2.00	532.00	85	104	\N	7	85	ใช้ใน สระไดร์	6	2026-11-23 16:54:00
306	3	USAGE	-8.00	8532.00	86	105	\N	7	86	ใช้ใน สระไดร์	3	2026-11-24 10:32:00
307	15	USAGE	-2.00	530.00	86	105	\N	7	86	ใช้ใน สระไดร์	3	2026-11-24 10:32:00
308	3	USAGE	-5.00	8527.00	86	106	\N	4	86	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-24 10:32:00
309	4	USAGE	-1.00	26.00	86	106	\N	4	86	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-24 10:32:00
310	5	USAGE	-30.00	1950.00	87	107	\N	2	87	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-24 11:32:00
311	6	USAGE	-20.00	3700.00	87	107	\N	2	87	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-24 11:32:00
312	7	USAGE	-10.00	260.00	87	107	\N	2	87	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-24 11:32:00
313	5	USAGE	-30.00	1920.00	88	108	\N	2	88	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-24 12:46:00
314	6	USAGE	-20.00	3680.00	88	108	\N	2	88	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-24 12:46:00
315	7	USAGE	-10.00	250.00	88	108	\N	2	88	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-24 12:46:00
316	14	USAGE	-1.00	6.00	88	\N	\N	\N	88	ขายหน้าร้าน	6	2026-11-24 12:46:00
366	2	USAGE	-40.00	4735.00	101	124	\N	5	101	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 14:06:00
367	11	USAGE	-40.00	2080.00	101	124	\N	5	101	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 14:06:00
368	15	USAGE	-3.00	520.00	101	124	\N	5	101	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 14:06:00
369	16	USAGE	-20.00	1040.00	101	124	\N	5	101	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 14:06:00
370	8	USAGE	-25.00	105.00	101	125	\N	3	101	ใช้ใน Preset C — ดัดธรรมชาติ	5	2026-11-28 14:06:00
371	9	USAGE	-15.00	765.00	101	125	\N	3	101	ใช้ใน Preset C — ดัดธรรมชาติ	5	2026-11-28 14:06:00
372	10	USAGE	-5.00	65.00	101	125	\N	3	101	ใช้ใน Preset C — ดัดธรรมชาติ	5	2026-11-28 14:06:00
319	7	DAMAGE	-120.00	130.00	\N	\N	\N	\N	\N	ขวดแตกตอนจัดชั้น	2	2026-12-06 11:12:20.601456
320	5	USAGE	-30.00	1890.00	90	110	\N	2	90	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-26 10:34:00
321	6	USAGE	-20.00	3660.00	90	110	\N	2	90	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-26 10:34:00
322	7	USAGE	-10.00	120.00	90	110	\N	2	90	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-26 10:34:00
323	1	USAGE	-10.00	1360.00	91	111	\N	1	91	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-26 11:44:00
324	2	USAGE	-15.00	4890.00	91	111	\N	1	91	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-26 11:44:00
325	3	USAGE	-5.00	8514.00	91	111	\N	1	91	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-26 11:44:00
326	4	USAGE	-1.00	25.00	91	111	\N	1	91	ใช้ใน Preset A — ทำสีแฟชั่น	4	2026-11-26 11:44:00
327	8	USAGE	-25.00	130.00	91	112	\N	3	91	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-26 11:44:00
328	9	USAGE	-15.00	780.00	91	112	\N	3	91	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-26 11:44:00
329	10	USAGE	-5.00	70.00	91	112	\N	3	91	ใช้ใน Preset C — ดัดธรรมชาติ	4	2026-11-26 11:44:00
330	2	USAGE	-30.00	4860.00	92	113	\N	6	92	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-26 13:10:00
331	3	USAGE	-5.00	8509.00	92	113	\N	6	92	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-26 13:10:00
332	12	USAGE	-30.00	190.00	92	113	\N	6	92	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-26 13:10:00
333	4	USAGE	-1.00	24.00	92	\N	\N	\N	92	ขายหน้าร้าน	3	2026-11-26 13:10:00
334	3	USAGE	-5.00	8504.00	93	114	\N	4	93	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-26 14:20:00
335	4	USAGE	-1.00	23.00	93	114	\N	4	93	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-26 14:20:00
336	1	USAGE	-10.00	1350.00	94	115	\N	1	94	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-26 15:20:00
337	2	USAGE	-15.00	4845.00	94	115	\N	1	94	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-26 15:20:00
338	3	USAGE	-5.00	8499.00	94	115	\N	1	94	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-26 15:20:00
339	4	USAGE	-1.00	22.00	94	115	\N	1	94	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-11-26 15:20:00
340	1	PURCHASE	300.00	1650.00	\N	\N	3	\N	\N	รับของตาม PO-20261206-XYPO	3	2026-11-26 04:12:18.237
341	5	PURCHASE	500.00	2390.00	\N	\N	3	\N	\N	รับของตาม PO-20261206-XYPO	3	2026-11-26 04:12:18.237
342	3	USAGE	-5.00	8494.00	95	116	\N	4	95	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-11-27 10:39:00
343	4	USAGE	-1.00	21.00	95	116	\N	4	95	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-11-27 10:39:00
344	3	USAGE	-8.00	8486.00	95	117	\N	7	95	ใช้ใน สระไดร์	5	2026-11-27 10:39:00
345	15	USAGE	-2.00	526.00	95	117	\N	7	95	ใช้ใน สระไดร์	5	2026-11-27 10:39:00
346	5	USAGE	-30.00	2360.00	96	118	\N	2	96	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-27 11:55:00
347	6	USAGE	-20.00	3640.00	96	118	\N	2	96	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-27 11:55:00
373	13	USAGE	-1.00	1.00	101	\N	\N	\N	101	ขายหน้าร้าน	5	2026-11-28 14:06:00
374	1	USAGE	-10.00	1620.00	102	126	\N	1	102	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-28 15:23:00
375	2	USAGE	-15.00	4720.00	102	126	\N	1	102	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-28 15:23:00
376	3	USAGE	-5.00	8466.00	102	126	\N	1	102	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-28 15:23:00
377	4	USAGE	-1.00	17.00	102	126	\N	1	102	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-11-28 15:23:00
378	3	USAGE	-5.00	8461.00	103	127	\N	4	103	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-28 16:39:00
379	4	USAGE	-1.00	16.00	103	127	\N	4	103	ใช้ใน ทรีทเม้นท์บำรุง	4	2026-11-28 16:39:00
380	3	USAGE	-8.00	8453.00	104	128	\N	7	104	ใช้ใน สระไดร์	3	2026-11-28 17:49:00
381	15	USAGE	-2.00	518.00	104	128	\N	7	104	ใช้ใน สระไดร์	3	2026-11-28 17:49:00
382	8	USAGE	-25.00	80.00	104	129	\N	3	104	ใช้ใน Preset C — ดัดธรรมชาติ	3	2026-11-28 17:49:00
383	9	USAGE	-15.00	750.00	104	129	\N	3	104	ใช้ใน Preset C — ดัดธรรมชาติ	3	2026-11-28 17:49:00
384	10	USAGE	-5.00	60.00	104	129	\N	3	104	ใช้ใน Preset C — ดัดธรรมชาติ	3	2026-11-28 17:49:00
385	3	USAGE	-8.00	8445.00	105	130	\N	7	105	ใช้ใน สระไดร์	6	2026-11-29 10:44:00
386	15	USAGE	-2.00	516.00	105	130	\N	7	105	ใช้ใน สระไดร์	6	2026-11-29 10:44:00
387	3	USAGE	-8.00	8437.00	106	131	\N	7	106	ใช้ใน สระไดร์	6	2026-11-29 11:54:00
388	15	USAGE	-2.00	514.00	106	131	\N	7	106	ใช้ใน สระไดร์	6	2026-11-29 11:54:00
389	5	USAGE	-30.00	2300.00	107	132	\N	2	107	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-29 12:48:00
390	6	USAGE	-20.00	3600.00	107	132	\N	2	107	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-29 12:48:00
391	7	USAGE	-10.00	90.00	107	132	\N	2	107	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-29 12:48:00
392	5	USAGE	-30.00	2270.00	108	133	\N	2	108	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-29 14:03:00
393	6	USAGE	-20.00	3580.00	108	133	\N	2	108	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-29 14:03:00
394	7	USAGE	-10.00	80.00	108	133	\N	2	108	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-29 14:03:00
348	7	USAGE	-10.00	110.00	96	118	\N	2	96	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-27 11:55:00
349	1	USAGE	-10.00	1640.00	97	119	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
350	2	USAGE	-15.00	4830.00	97	119	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
351	3	USAGE	-5.00	8481.00	97	119	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
352	4	USAGE	-1.00	20.00	97	119	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
353	1	USAGE	-10.00	1630.00	97	120	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
354	2	USAGE	-15.00	4815.00	97	120	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
355	3	USAGE	-5.00	8476.00	97	120	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
356	4	USAGE	-1.00	19.00	97	120	\N	1	97	ใช้ใน Preset A — ทำสีแฟชั่น	2	2026-11-27 13:10:00
357	3	USAGE	-5.00	8471.00	98	121	\N	4	98	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-28 10:35:00
358	4	USAGE	-1.00	18.00	98	121	\N	4	98	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-28 10:35:00
359	2	USAGE	-40.00	4775.00	99	122	\N	5	99	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 11:52:00
360	11	USAGE	-40.00	2120.00	99	122	\N	5	99	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 11:52:00
361	15	USAGE	-3.00	523.00	99	122	\N	5	99	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 11:52:00
362	16	USAGE	-20.00	1060.00	99	122	\N	5	99	ใช้ใน Preset D — ไฮไลท์	5	2026-11-28 11:52:00
363	5	USAGE	-30.00	2330.00	100	123	\N	2	100	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-28 12:52:00
364	6	USAGE	-20.00	3620.00	100	123	\N	2	100	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-28 12:52:00
365	7	USAGE	-10.00	100.00	100	123	\N	2	100	ใช้ใน Preset B — ยืดเคราติน	2	2026-11-28 12:52:00
434	3	USAGE	-5.00	8381.00	119	148	\N	4	119	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-12-01 11:43:00
435	4	USAGE	-1.00	10.00	119	148	\N	4	119	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-12-01 11:43:00
436	4	USAGE	-1.00	9.00	119	\N	\N	\N	119	ขายหน้าร้าน	5	2026-12-01 11:43:00
437	5	USAGE	-30.00	2180.00	120	149	\N	2	120	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-01 13:13:00
438	6	USAGE	-20.00	3520.00	120	149	\N	2	120	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-01 13:13:00
439	7	USAGE	-10.00	50.00	120	149	\N	2	120	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-01 13:13:00
440	14	USAGE	-1.00	5.00	120	\N	\N	\N	120	ขายหน้าร้าน	6	2026-12-01 13:13:00
441	3	USAGE	-8.00	8373.00	121	150	\N	7	121	ใช้ใน สระไดร์	5	2026-12-01 14:14:00
442	15	USAGE	-2.00	499.00	121	150	\N	7	121	ใช้ใน สระไดร์	5	2026-12-01 14:14:00
451	14	USAGE	-1.00	4.00	124	\N	\N	\N	124	ขายหน้าร้าน	2	2026-12-03 12:49:00
452	5	USAGE	-30.00	2150.00	125	154	\N	2	125	ใช้ใน Preset B — ยืดเคราติน	2	2026-12-04 10:43:00
453	6	USAGE	-20.00	3500.00	125	154	\N	2	125	ใช้ใน Preset B — ยืดเคราติน	2	2026-12-04 10:43:00
454	7	USAGE	-10.00	40.00	125	154	\N	2	125	ใช้ใน Preset B — ยืดเคราติน	2	2026-12-04 10:43:00
455	3	USAGE	-5.00	8358.00	126	155	\N	4	126	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-12-04 11:42:00
456	4	USAGE	-1.00	7.00	126	155	\N	4	126	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-12-04 11:42:00
457	3	USAGE	-8.00	8350.00	127	156	\N	7	127	ใช้ใน สระไดร์	6	2026-12-04 13:03:00
458	15	USAGE	-2.00	497.00	127	156	\N	7	127	ใช้ใน สระไดร์	6	2026-12-04 13:03:00
459	1	USAGE	-10.00	1610.00	128	157	\N	1	128	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-12-05 10:44:00
460	2	USAGE	-15.00	4495.00	128	157	\N	1	128	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-12-05 10:44:00
461	3	USAGE	-5.00	8345.00	128	157	\N	1	128	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-12-05 10:44:00
462	4	USAGE	-1.00	6.00	128	157	\N	1	128	ใช้ใน Preset A — ทำสีแฟชั่น	3	2026-12-05 10:44:00
463	3	USAGE	-8.00	8337.00	129	158	\N	7	129	ใช้ใน สระไดร์	5	2026-12-05 11:43:00
464	15	USAGE	-2.00	495.00	129	158	\N	7	129	ใช้ใน สระไดร์	5	2026-12-05 11:43:00
465	8	USAGE	-25.00	30.00	129	159	\N	3	129	ใช้ใน Preset C — ดัดธรรมชาติ	5	2026-12-05 11:43:00
395	5	USAGE	-30.00	2240.00	109	134	\N	2	109	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-29 15:41:00
396	6	USAGE	-20.00	3560.00	109	134	\N	2	109	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-29 15:41:00
397	7	USAGE	-10.00	70.00	109	134	\N	2	109	ใช้ใน Preset B — ยืดเคราติน	6	2026-11-29 15:41:00
398	3	USAGE	-8.00	8429.00	109	135	\N	7	109	ใช้ใน สระไดร์	6	2026-11-29 15:41:00
399	15	USAGE	-2.00	512.00	109	135	\N	7	109	ใช้ใน สระไดร์	6	2026-11-29 15:41:00
400	3	USAGE	-5.00	8424.00	110	136	\N	4	110	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-29 16:42:00
401	4	USAGE	-1.00	15.00	110	136	\N	4	110	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-29 16:42:00
402	2	USAGE	-40.00	4680.00	111	137	\N	5	111	ใช้ใน Preset D — ไฮไลท์	6	2026-11-29 17:57:00
403	11	USAGE	-40.00	2040.00	111	137	\N	5	111	ใช้ใน Preset D — ไฮไลท์	6	2026-11-29 17:57:00
404	15	USAGE	-3.00	509.00	111	137	\N	5	111	ใช้ใน Preset D — ไฮไลท์	6	2026-11-29 17:57:00
405	16	USAGE	-20.00	1020.00	111	137	\N	5	111	ใช้ใน Preset D — ไฮไลท์	6	2026-11-29 17:57:00
406	5	USAGE	-30.00	2210.00	112	138	\N	2	112	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-29 19:15:00
407	6	USAGE	-20.00	3540.00	112	138	\N	2	112	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-29 19:15:00
408	7	USAGE	-10.00	60.00	112	138	\N	2	112	ใช้ใน Preset B — ยืดเคราติน	3	2026-11-29 19:15:00
409	3	USAGE	-5.00	8419.00	113	139	\N	4	113	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-29 20:26:00
410	4	USAGE	-1.00	14.00	113	139	\N	4	113	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-11-29 20:26:00
411	3	USAGE	-8.00	8411.00	113	140	\N	7	113	ใช้ใน สระไดร์	3	2026-11-29 20:26:00
412	15	USAGE	-2.00	507.00	113	140	\N	7	113	ใช้ใน สระไดร์	3	2026-11-29 20:26:00
413	3	USAGE	-5.00	8406.00	114	141	\N	4	114	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-30 10:40:00
414	4	USAGE	-1.00	13.00	114	141	\N	4	114	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-30 10:40:00
415	3	USAGE	-5.00	8401.00	115	142	\N	4	115	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-30 11:44:00
416	4	USAGE	-1.00	12.00	115	142	\N	4	115	ใช้ใน ทรีทเม้นท์บำรุง	2	2026-11-30 11:44:00
417	2	USAGE	-40.00	4640.00	116	143	\N	5	116	ใช้ใน Preset D — ไฮไลท์	6	2026-11-30 12:48:00
418	11	USAGE	-40.00	2000.00	116	143	\N	5	116	ใช้ใน Preset D — ไฮไลท์	6	2026-11-30 12:48:00
419	15	USAGE	-3.00	504.00	116	143	\N	5	116	ใช้ใน Preset D — ไฮไลท์	6	2026-11-30 12:48:00
420	16	USAGE	-20.00	1000.00	116	143	\N	5	116	ใช้ใน Preset D — ไฮไลท์	6	2026-11-30 12:48:00
421	3	USAGE	-5.00	8396.00	116	144	\N	4	116	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-30 12:48:00
422	4	USAGE	-1.00	11.00	116	144	\N	4	116	ใช้ใน ทรีทเม้นท์บำรุง	6	2026-11-30 12:48:00
423	2	USAGE	-30.00	4610.00	117	145	\N	6	117	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-30 14:11:00
424	3	USAGE	-5.00	8391.00	117	145	\N	6	117	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-30 14:11:00
425	12	USAGE	-30.00	160.00	117	145	\N	6	117	ใช้ใน Preset E — ปิดผมขาว	3	2026-11-30 14:11:00
426	13	USAGE	-1.00	0.00	117	\N	\N	\N	117	ขายหน้าร้าน	3	2026-11-30 14:11:00
427	2	USAGE	-30.00	4580.00	118	146	\N	6	118	ใช้ใน Preset E — ปิดผมขาว	3	2026-12-01 10:45:00
428	3	USAGE	-5.00	8386.00	118	146	\N	6	118	ใช้ใน Preset E — ปิดผมขาว	3	2026-12-01 10:45:00
429	12	USAGE	-30.00	130.00	118	146	\N	6	118	ใช้ใน Preset E — ปิดผมขาว	3	2026-12-01 10:45:00
430	2	USAGE	-40.00	4540.00	118	147	\N	5	118	ใช้ใน Preset D — ไฮไลท์	3	2026-12-01 10:45:00
431	11	USAGE	-40.00	1960.00	118	147	\N	5	118	ใช้ใน Preset D — ไฮไลท์	3	2026-12-01 10:45:00
432	15	USAGE	-3.00	501.00	118	147	\N	5	118	ใช้ใน Preset D — ไฮไลท์	3	2026-12-01 10:45:00
433	16	USAGE	-20.00	980.00	118	147	\N	5	118	ใช้ใน Preset D — ไฮไลท์	3	2026-12-01 10:45:00
443	3	USAGE	-5.00	8368.00	122	151	\N	4	122	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-12-03 10:40:00
444	4	USAGE	-1.00	8.00	122	151	\N	4	122	ใช้ใน ทรีทเม้นท์บำรุง	5	2026-12-03 10:40:00
445	2	USAGE	-30.00	4510.00	123	152	\N	6	123	ใช้ใน Preset E — ปิดผมขาว	4	2026-12-03 11:40:00
446	3	USAGE	-5.00	8363.00	123	152	\N	6	123	ใช้ใน Preset E — ปิดผมขาว	4	2026-12-03 11:40:00
447	12	USAGE	-30.00	100.00	123	152	\N	6	123	ใช้ใน Preset E — ปิดผมขาว	4	2026-12-03 11:40:00
448	8	USAGE	-25.00	55.00	124	153	\N	3	124	ใช้ใน Preset C — ดัดธรรมชาติ	2	2026-12-03 12:49:00
449	9	USAGE	-15.00	735.00	124	153	\N	3	124	ใช้ใน Preset C — ดัดธรรมชาติ	2	2026-12-03 12:49:00
450	10	USAGE	-5.00	55.00	124	153	\N	3	124	ใช้ใน Preset C — ดัดธรรมชาติ	2	2026-12-03 12:49:00
468	3	USAGE	-8.00	8329.00	130	160	\N	7	130	ใช้ใน สระไดร์	4	2026-12-05 13:06:00
469	15	USAGE	-2.00	493.00	130	160	\N	7	130	ใช้ใน สระไดร์	4	2026-12-05 13:06:00
470	2	USAGE	-30.00	4465.00	131	161	\N	6	131	ใช้ใน Preset E — ปิดผมขาว	6	2026-12-05 14:00:00
471	3	USAGE	-5.00	8324.00	131	161	\N	6	131	ใช้ใน Preset E — ปิดผมขาว	6	2026-12-05 14:00:00
472	12	USAGE	-30.00	70.00	131	161	\N	6	131	ใช้ใน Preset E — ปิดผมขาว	6	2026-12-05 14:00:00
473	3	USAGE	-8.00	8316.00	131	162	\N	7	131	ใช้ใน สระไดร์	6	2026-12-05 14:00:00
474	15	USAGE	-2.00	491.00	131	162	\N	7	131	ใช้ใน สระไดร์	6	2026-12-05 14:00:00
475	3	USAGE	-8.00	8308.00	132	163	\N	7	132	ใช้ใน สระไดร์	3	2026-12-05 15:41:00
476	15	USAGE	-2.00	489.00	132	163	\N	7	132	ใช้ใน สระไดร์	3	2026-12-05 15:41:00
477	2	USAGE	-40.00	4425.00	133	164	\N	5	133	ใช้ใน Preset D — ไฮไลท์	6	2026-12-05 16:42:00
478	11	USAGE	-40.00	1920.00	133	164	\N	5	133	ใช้ใน Preset D — ไฮไลท์	6	2026-12-05 16:42:00
479	15	USAGE	-3.00	486.00	133	164	\N	5	133	ใช้ใน Preset D — ไฮไลท์	6	2026-12-05 16:42:00
480	16	USAGE	-20.00	960.00	133	164	\N	5	133	ใช้ใน Preset D — ไฮไลท์	6	2026-12-05 16:42:00
481	5	USAGE	-30.00	2120.00	133	165	\N	2	133	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-05 16:42:00
482	6	USAGE	-20.00	3480.00	133	165	\N	2	133	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-05 16:42:00
483	7	USAGE	-10.00	30.00	133	165	\N	2	133	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-05 16:42:00
484	2	USAGE	-30.00	4395.00	134	166	\N	6	134	ใช้ใน Preset E — ปิดผมขาว	2	2026-12-05 18:05:00
485	3	USAGE	-5.00	8303.00	134	166	\N	6	134	ใช้ใน Preset E — ปิดผมขาว	2	2026-12-05 18:05:00
486	12	USAGE	-30.00	40.00	134	166	\N	6	134	ใช้ใน Preset E — ปิดผมขาว	2	2026-12-05 18:05:00
491	3	USAGE	-5.00	8293.00	136	168	\N	4	136	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-12-06 11:59:00
492	4	USAGE	-1.00	4.00	136	168	\N	4	136	ใช้ใน ทรีทเม้นท์บำรุง	3	2026-12-06 11:59:00
493	2	USAGE	-30.00	4350.00	137	169	\N	6	137	ใช้ใน Preset E — ปิดผมขาว	6	2026-12-06 12:56:00
494	3	USAGE	-5.00	8288.00	137	169	\N	6	137	ใช้ใน Preset E — ปิดผมขาว	6	2026-12-06 12:56:00
495	12	USAGE	-30.00	10.00	137	169	\N	6	137	ใช้ใน Preset E — ปิดผมขาว	6	2026-12-06 12:56:00
496	5	USAGE	-30.00	2090.00	137	170	\N	2	137	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-06 12:56:00
497	6	USAGE	-20.00	3460.00	137	170	\N	2	137	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-06 12:56:00
466	9	USAGE	-15.00	720.00	129	159	\N	3	129	ใช้ใน Preset C — ดัดธรรมชาติ	5	2026-12-05 11:43:00
467	10	USAGE	-5.00	50.00	129	159	\N	3	129	ใช้ใน Preset C — ดัดธรรมชาติ	5	2026-12-05 11:43:00
487	1	USAGE	-10.00	1600.00	135	167	\N	1	135	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:18:00
488	2	USAGE	-15.00	4380.00	135	167	\N	1	135	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:18:00
489	3	USAGE	-5.00	8298.00	135	167	\N	1	135	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:18:00
490	4	USAGE	-1.00	5.00	135	167	\N	1	135	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:18:00
498	7	USAGE	-10.00	20.00	137	170	\N	2	137	ใช้ใน Preset B — ยืดเคราติน	6	2026-12-06 12:56:00
499	3	USAGE	-8.00	8280.00	138	171	\N	7	138	ใช้ใน สระไดร์	4	2026-12-06 11:06:21.769
500	15	USAGE	-2.00	484.00	138	171	\N	7	138	ใช้ใน สระไดร์	4	2026-12-06 11:06:21.769
501	3	USAGE	-8.00	8272.00	139	172	\N	7	139	ใช้ใน สระไดร์	6	2026-12-06 10:38:21.788
502	15	USAGE	-2.00	482.00	139	172	\N	7	139	ใช้ใน สระไดร์	6	2026-12-06 10:38:21.788
503	1	USAGE	-10.00	1590.00	139	173	\N	1	139	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:38:21.788
504	2	USAGE	-15.00	4335.00	139	173	\N	1	139	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:38:21.788
505	3	USAGE	-5.00	8267.00	139	173	\N	1	139	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:38:21.788
506	4	USAGE	-1.00	3.00	139	173	\N	1	139	ใช้ใน Preset A — ทำสีแฟชั่น	6	2026-12-06 10:38:21.788
507	5	USAGE	-30.00	2060.00	140	174	\N	2	140	ใช้ใน Preset B — ยืดเคราติน	2	2026-12-06 10:22:21.809
508	6	USAGE	-20.00	3440.00	140	174	\N	2	140	ใช้ใน Preset B — ยืดเคราติน	2	2026-12-06 10:22:21.809
509	7	USAGE	-10.00	10.00	140	174	\N	2	140	ใช้ใน Preset B — ยืดเคราติน	2	2026-12-06 10:22:21.809
510	3	USAGE	-8.00	8259.00	140	175	\N	7	140	ใช้ใน สระไดร์	2	2026-12-06 10:22:21.809
511	15	USAGE	-2.00	480.00	140	175	\N	7	140	ใช้ใน สระไดร์	2	2026-12-06 10:22:21.809
\.


--
-- Data for Name: order_details; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_details (order_detail_id, order_id, item_type, service_id, product_id, preset_id, quantity, unit_price, subtotal, staff_id) FROM stdin;
1	1	SERVICE	8	\N	7	1	200.00	200.00	5
2	1	SERVICE	2	\N	2	1	2500.00	2500.00	5
3	2	SERVICE	2	\N	2	1	2500.00	2500.00	2
4	2	SERVICE	8	\N	7	1	200.00	200.00	2
5	3	SERVICE	3	\N	3	1	1800.00	1800.00	6
6	3	PRODUCT	\N	14	\N	1	590.00	590.00	6
7	4	SERVICE	8	\N	7	1	200.00	200.00	5
8	4	PRODUCT	\N	4	\N	1	120.00	120.00	5
9	5	SERVICE	1	\N	1	1	1500.00	1500.00	2
10	5	PRODUCT	\N	13	\N	1	390.00	390.00	2
11	6	SERVICE	3	\N	3	1	1800.00	1800.00	2
12	6	SERVICE	1	\N	1	1	1500.00	1500.00	2
13	7	SERVICE	7	\N	6	1	1200.00	1200.00	6
14	7	SERVICE	8	\N	7	1	200.00	200.00	6
15	7	PRODUCT	\N	4	\N	1	120.00	120.00	6
16	8	SERVICE	2	\N	2	1	2500.00	2500.00	4
17	9	SERVICE	5	\N	4	1	600.00	600.00	2
18	10	SERVICE	8	\N	7	1	200.00	200.00	4
19	11	SERVICE	5	\N	4	1	600.00	600.00	6
20	12	SERVICE	8	\N	7	1	200.00	200.00	4
21	13	SERVICE	8	\N	7	1	200.00	200.00	5
22	14	SERVICE	7	\N	6	1	1200.00	1200.00	5
23	14	PRODUCT	\N	4	\N	1	120.00	120.00	5
24	15	SERVICE	5	\N	4	1	600.00	600.00	6
25	16	SERVICE	1	\N	1	1	1500.00	1500.00	5
26	16	SERVICE	2	\N	2	1	2500.00	2500.00	5
27	17	SERVICE	8	\N	7	1	200.00	200.00	3
28	18	SERVICE	5	\N	4	1	600.00	600.00	2
29	18	PRODUCT	\N	13	\N	1	390.00	390.00	2
30	19	SERVICE	3	\N	3	1	1800.00	1800.00	4
31	20	SERVICE	7	\N	6	1	1200.00	1200.00	5
32	20	SERVICE	8	\N	7	1	200.00	200.00	5
33	21	SERVICE	6	\N	5	1	2200.00	2200.00	4
34	22	SERVICE	7	\N	6	1	1200.00	1200.00	4
35	23	SERVICE	5	\N	4	1	600.00	600.00	6
36	24	SERVICE	5	\N	4	1	600.00	600.00	2
37	25	SERVICE	2	\N	2	1	2500.00	2500.00	5
38	26	SERVICE	2	\N	2	1	2500.00	2500.00	3
39	27	SERVICE	7	\N	6	1	1200.00	1200.00	5
40	28	SERVICE	8	\N	7	1	200.00	200.00	5
41	28	PRODUCT	\N	14	\N	1	590.00	590.00	5
42	29	SERVICE	5	\N	4	1	600.00	600.00	2
43	29	SERVICE	1	\N	1	1	1500.00	1500.00	2
44	30	SERVICE	7	\N	6	1	1200.00	1200.00	6
45	31	SERVICE	5	\N	4	1	600.00	600.00	4
46	32	SERVICE	5	\N	4	1	600.00	600.00	4
47	33	SERVICE	5	\N	4	1	600.00	600.00	3
48	33	SERVICE	8	\N	7	1	200.00	200.00	3
49	34	SERVICE	1	\N	1	1	1500.00	1500.00	2
50	35	SERVICE	3	\N	3	1	1800.00	1800.00	6
51	36	SERVICE	8	\N	7	1	200.00	200.00	4
52	36	PRODUCT	\N	14	\N	1	590.00	590.00	4
53	37	SERVICE	1	\N	1	1	1500.00	1500.00	5
54	38	SERVICE	7	\N	6	1	1200.00	1200.00	3
55	39	SERVICE	5	\N	4	1	600.00	600.00	3
56	40	SERVICE	5	\N	4	1	600.00	600.00	6
57	40	PRODUCT	\N	13	\N	1	390.00	390.00	6
58	41	SERVICE	7	\N	6	1	1200.00	1200.00	2
59	42	SERVICE	2	\N	2	1	2500.00	2500.00	5
60	43	SERVICE	5	\N	4	1	600.00	600.00	5
61	44	SERVICE	2	\N	2	1	2500.00	2500.00	4
62	45	SERVICE	7	\N	6	1	1200.00	1200.00	6
63	45	PRODUCT	\N	13	\N	1	390.00	390.00	6
64	46	SERVICE	8	\N	7	1	200.00	200.00	5
65	46	SERVICE	7	\N	6	1	1200.00	1200.00	5
66	47	SERVICE	7	\N	6	1	1200.00	1200.00	6
67	48	SERVICE	8	\N	7	1	200.00	200.00	5
68	48	SERVICE	8	\N	7	1	200.00	200.00	5
69	48	PRODUCT	\N	4	\N	1	120.00	120.00	5
70	49	SERVICE	1	\N	1	1	1500.00	1500.00	4
71	50	SERVICE	6	\N	5	1	2200.00	2200.00	3
72	51	SERVICE	1	\N	1	1	1500.00	1500.00	5
73	52	SERVICE	6	\N	5	1	2200.00	2200.00	3
74	53	SERVICE	8	\N	7	1	200.00	200.00	4
75	54	SERVICE	6	\N	5	1	2200.00	2200.00	5
76	55	SERVICE	1	\N	1	1	1500.00	1500.00	6
77	56	SERVICE	1	\N	1	1	1500.00	1500.00	5
78	57	SERVICE	3	\N	3	1	1800.00	1800.00	4
79	57	SERVICE	3	\N	3	1	1800.00	1800.00	4
80	58	SERVICE	7	\N	6	1	1200.00	1200.00	5
81	59	SERVICE	5	\N	4	1	600.00	600.00	3
82	60	SERVICE	2	\N	2	1	2500.00	2500.00	4
83	61	SERVICE	2	\N	2	1	2500.00	2500.00	2
84	61	SERVICE	8	\N	7	1	200.00	200.00	2
85	62	SERVICE	8	\N	7	1	200.00	200.00	4
86	63	SERVICE	8	\N	7	1	200.00	200.00	4
87	64	SERVICE	8	\N	7	1	200.00	200.00	6
88	65	SERVICE	8	\N	7	1	200.00	200.00	2
89	65	SERVICE	7	\N	6	1	1200.00	1200.00	2
90	66	SERVICE	7	\N	6	1	1200.00	1200.00	3
91	66	SERVICE	7	\N	6	1	1200.00	1200.00	3
92	67	SERVICE	7	\N	6	1	1200.00	1200.00	6
93	68	SERVICE	7	\N	6	1	1200.00	1200.00	3
94	68	SERVICE	1	\N	1	1	1500.00	1500.00	3
95	69	SERVICE	5	\N	4	1	600.00	600.00	2
96	69	SERVICE	5	\N	4	1	600.00	600.00	2
97	70	SERVICE	5	\N	4	1	600.00	600.00	3
98	71	SERVICE	8	\N	7	1	200.00	200.00	4
99	72	SERVICE	1	\N	1	1	1500.00	1500.00	6
100	73	SERVICE	7	\N	6	1	1200.00	1200.00	3
101	74	SERVICE	6	\N	5	1	2200.00	2200.00	2
102	75	SERVICE	7	\N	6	1	1200.00	1200.00	2
103	75	SERVICE	7	\N	6	1	1200.00	1200.00	2
104	76	SERVICE	8	\N	7	1	200.00	200.00	5
105	77	SERVICE	2	\N	2	1	2500.00	2500.00	3
106	78	SERVICE	6	\N	5	1	2200.00	2200.00	3
107	79	SERVICE	3	\N	3	1	1800.00	1800.00	3
108	79	SERVICE	8	\N	7	1	200.00	200.00	3
109	80	SERVICE	2	\N	2	1	2500.00	2500.00	3
110	81	SERVICE	1	\N	1	1	1500.00	1500.00	3
111	81	SERVICE	2	\N	2	1	2500.00	2500.00	3
112	81	PRODUCT	\N	4	\N	1	120.00	120.00	3
113	82	SERVICE	7	\N	6	1	1200.00	1200.00	3
114	83	SERVICE	7	\N	6	1	1200.00	1200.00	2
115	84	SERVICE	2	\N	2	1	2500.00	2500.00	6
116	85	SERVICE	8	\N	7	1	200.00	200.00	6
117	86	SERVICE	8	\N	7	1	200.00	200.00	3
118	86	SERVICE	5	\N	4	1	600.00	600.00	3
119	87	SERVICE	2	\N	2	1	2500.00	2500.00	3
120	88	SERVICE	2	\N	2	1	2500.00	2500.00	6
121	88	PRODUCT	\N	14	\N	1	590.00	590.00	6
138	101	SERVICE	6	\N	5	1	2200.00	2200.00	5
139	101	SERVICE	3	\N	3	1	1800.00	1800.00	5
140	101	PRODUCT	\N	13	\N	1	390.00	390.00	5
141	102	SERVICE	1	\N	1	1	1500.00	1500.00	6
142	103	SERVICE	5	\N	4	1	600.00	600.00	4
143	104	SERVICE	8	\N	7	1	200.00	200.00	3
144	104	SERVICE	3	\N	3	1	1800.00	1800.00	3
145	105	SERVICE	8	\N	7	1	200.00	200.00	6
146	106	SERVICE	8	\N	7	1	200.00	200.00	6
147	107	SERVICE	2	\N	2	1	2500.00	2500.00	2
148	108	SERVICE	2	\N	2	1	2500.00	2500.00	2
149	109	SERVICE	2	\N	2	1	2500.00	2500.00	6
150	109	SERVICE	8	\N	7	1	200.00	200.00	6
151	110	SERVICE	5	\N	4	1	600.00	600.00	6
152	111	SERVICE	6	\N	5	1	2200.00	2200.00	6
153	112	SERVICE	2	\N	2	1	2500.00	2500.00	3
154	113	SERVICE	5	\N	4	1	600.00	600.00	3
155	113	SERVICE	8	\N	7	1	200.00	200.00	3
156	114	SERVICE	5	\N	4	1	600.00	600.00	2
157	115	SERVICE	5	\N	4	1	600.00	600.00	2
158	116	SERVICE	6	\N	5	1	2200.00	2200.00	6
159	116	SERVICE	5	\N	4	1	600.00	600.00	6
160	117	SERVICE	7	\N	6	1	1200.00	1200.00	3
161	117	PRODUCT	\N	13	\N	1	390.00	390.00	3
162	118	SERVICE	7	\N	6	1	1200.00	1200.00	3
163	118	SERVICE	6	\N	5	1	2200.00	2200.00	3
169	122	SERVICE	5	\N	4	1	600.00	600.00	5
170	123	SERVICE	7	\N	6	1	1200.00	1200.00	4
171	124	SERVICE	3	\N	3	1	1800.00	1800.00	2
179	130	SERVICE	8	\N	7	1	200.00	200.00	4
180	131	SERVICE	7	\N	6	1	1200.00	1200.00	6
181	131	SERVICE	8	\N	7	1	200.00	200.00	6
182	132	SERVICE	8	\N	7	1	200.00	200.00	3
183	133	SERVICE	6	\N	5	1	2200.00	2200.00	6
184	133	SERVICE	2	\N	2	1	2500.00	2500.00	6
185	134	SERVICE	7	\N	6	1	1200.00	1200.00	2
187	136	SERVICE	5	\N	4	1	600.00	600.00	3
188	137	SERVICE	7	\N	6	1	1200.00	1200.00	6
189	137	SERVICE	2	\N	2	1	2500.00	2500.00	6
122	89	SERVICE	8	\N	7	1	200.00	200.00	2
123	90	SERVICE	2	\N	2	1	2500.00	2500.00	3
124	91	SERVICE	1	\N	1	1	1500.00	1500.00	4
125	91	SERVICE	3	\N	3	1	1800.00	1800.00	4
126	92	SERVICE	7	\N	6	1	1200.00	1200.00	3
127	92	PRODUCT	\N	4	\N	1	120.00	120.00	3
128	93	SERVICE	5	\N	4	1	600.00	600.00	4
129	94	SERVICE	1	\N	1	1	1500.00	1500.00	3
130	95	SERVICE	5	\N	4	1	600.00	600.00	5
131	95	SERVICE	8	\N	7	1	200.00	200.00	5
132	96	SERVICE	2	\N	2	1	2500.00	2500.00	6
133	97	SERVICE	1	\N	1	1	1500.00	1500.00	2
134	97	SERVICE	1	\N	1	1	1500.00	1500.00	2
135	98	SERVICE	5	\N	4	1	600.00	600.00	2
136	99	SERVICE	6	\N	5	1	2200.00	2200.00	5
137	100	SERVICE	2	\N	2	1	2500.00	2500.00	2
164	119	SERVICE	5	\N	4	1	600.00	600.00	5
165	119	PRODUCT	\N	4	\N	1	120.00	120.00	5
166	120	SERVICE	2	\N	2	1	2500.00	2500.00	6
167	120	PRODUCT	\N	14	\N	1	590.00	590.00	6
168	121	SERVICE	8	\N	7	1	200.00	200.00	5
172	124	PRODUCT	\N	14	\N	1	590.00	590.00	2
173	125	SERVICE	2	\N	2	1	2500.00	2500.00	2
174	126	SERVICE	5	\N	4	1	600.00	600.00	3
175	127	SERVICE	8	\N	7	1	200.00	200.00	6
176	128	SERVICE	1	\N	1	1	1500.00	1500.00	3
177	129	SERVICE	8	\N	7	1	200.00	200.00	5
178	129	SERVICE	3	\N	3	1	1800.00	1800.00	5
186	135	SERVICE	1	\N	1	1	1500.00	1500.00	6
190	138	SERVICE	8	\N	7	1	200.00	200.00	4
191	139	SERVICE	8	\N	7	1	200.00	200.00	6
192	139	SERVICE	1	\N	1	1	1500.00	1500.00	6
193	140	SERVICE	2	\N	2	1	2500.00	2500.00	2
194	140	SERVICE	8	\N	7	1	200.00	200.00	2
\.


--
-- Data for Name: order_promotions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.order_promotions (order_promo_id, order_id, promo_id, discount_amount) FROM stdin;
1	13	3	30.00
2	14	3	198.00
3	27	1	120.00
4	43	1	60.00
5	54	2	200.00
6	57	3	540.00
7	64	3	30.00
8	68	1	270.00
9	76	3	30.00
10	79	1	200.00
11	86	1	80.00
12	95	1	80.00
13	99	1	220.00
14	100	3	375.00
15	101	3	658.50
16	114	3	90.00
17	118	3	510.00
18	119	3	108.00
19	123	3	180.00
20	129	1	200.00
21	131	3	210.00
22	134	1	120.00
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.orders (order_id, customer_id, session_id, total_amount, discount_amount, net_amount, payment_method, status, voided_at, voided_by, void_reason, customer_voucher_id, voucher_amount, voucher_treatments, paid_confirmed_by, order_date) FROM stdin;
31	8	31	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-12 13:18:00
48	62	48	520.00	0.00	520.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-15 16:57:00
1	10	1	2700.00	0.00	2700.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-06 12:57:00
18	2	18	990.00	0.00	990.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-08 16:00:00
2	26	2	2700.00	0.00	2700.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-06 14:21:00
32	59	32	600.00	0.00	600.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-12 14:26:00
19	1	19	1800.00	1800.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	2	1800.00	1.0	4	2026-11-08 17:07:00
3	24	3	2390.00	0.00	2390.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-06 14:26:00
42	49	42	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-14 15:21:00
4	9	4	320.00	0.00	320.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-06 15:19:00
20	30	20	1400.00	0.00	1400.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-08 18:55:00
54	4	54	2200.00	2200.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	3	2000.00	0.0	5	2026-11-16 15:24:00
5	16	5	1890.00	0.00	1890.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-06 16:13:00
33	55	33	800.00	0.00	800.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-12 16:46:00
21	57	21	2200.00	0.00	2200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-08 19:41:00
6	36	6	3300.00	0.00	3300.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-07 12:24:00
22	32	22	1200.00	0.00	1200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-09 11:49:00
7	17	7	1520.00	0.00	1520.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-07 13:58:00
43	60	43	600.00	60.00	540.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-14 16:38:00
34	29	34	1500.00	0.00	1500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-12 17:03:00
8	51	8	2500.00	0.00	2500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-07 13:59:00
23	57	23	600.00	0.00	600.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-09 13:15:00
9	57	9	600.00	0.00	600.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-07 15:34:00
10	19	10	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-07 16:23:00
24	24	24	600.00	0.00	600.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-09 14:10:00
11	22	11	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-07 17:44:00
49	30	49	1500.00	0.00	1500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-15 17:08:00
35	51	35	1800.00	0.00	1800.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-13 11:39:00
12	32	12	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-07 19:10:00
25	22	25	2500.00	0.00	2500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-09 16:05:00
13	33	13	200.00	30.00	170.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-07 20:37:00
26	62	26	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-10 11:44:00
14	29	14	1320.00	198.00	1122.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-07 22:04:00
44	16	44	2500.00	0.00	2500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-14 18:21:00
15	8	15	600.00	600.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	7	600.00	0.0	6	2026-11-08 12:04:00
27	46	27	1200.00	120.00	1080.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-10 13:16:00
16	53	16	4000.00	0.00	4000.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-08 14:14:00
36	12	36	790.00	790.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	11	790.00	0.0	4	2026-11-13 12:45:00
17	20	17	200.00	0.00	200.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-08 14:11:00
63	47	63	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-20 12:52:00
28	8	28	790.00	790.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	7	790.00	0.0	5	2026-11-10 14:49:00
37	27	37	1500.00	0.00	1500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-13 14:32:00
29	41	29	2100.00	0.00	2100.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-10 16:23:00
50	34	50	2200.00	0.00	2200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-15 17:53:00
45	26	45	1590.00	0.00	1590.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-15 11:55:00
30	30	30	1200.00	0.00	1200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-12 11:46:00
38	23	38	1200.00	0.00	1200.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-13 15:42:00
55	59	55	1500.00	0.00	1500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-17 11:47:00
39	1	39	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-14 11:49:00
46	27	46	1400.00	0.00	1400.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-15 13:57:00
40	39	40	990.00	0.00	990.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-14 13:20:00
51	32	51	1500.00	0.00	1500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-16 11:42:00
41	2	41	1200.00	0.00	1200.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-14 14:11:00
59	19	59	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-19 11:52:00
47	13	47	1200.00	1200.00	0.00	VOUCHER	VOIDED	2026-12-06 11:12:19.556325	2	ลูกค้าขอยกเลิก กดซ้ำ	12	1200.00	0.0	6	2026-11-15 14:15:00
52	18	52	2200.00	0.00	2200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-16 13:00:00
56	1	56	1500.00	0.00	1500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-17 13:04:00
70	63	70	600.00	0.00	600.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-21 15:35:00
53	55	53	200.00	0.00	200.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-16 14:09:00
62	6	62	200.00	0.00	200.00	CASH	VOIDED	2026-12-06 11:12:19.91469	2	ลูกค้าขอยกเลิก กดซ้ำ	\N	0.00	0.0	4	2026-11-20 12:02:00
60	36	60	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-19 13:41:00
57	56	57	3600.00	540.00	3060.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-17 15:14:00
68	51	68	2700.00	270.00	2430.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-21 14:05:00
58	43	58	1200.00	0.00	1200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-17 15:23:00
65	1	65	1400.00	0.00	1400.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-20 16:55:00
61	53	61	2700.00	0.00	2700.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-19 15:41:00
64	37	64	200.00	30.00	170.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-20 14:20:00
66	8	66	2400.00	2400.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	7	2400.00	0.0	3	2026-11-20 18:14:00
67	33	67	1200.00	0.00	1200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-21 11:21:00
69	48	69	1200.00	0.00	1200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-21 14:51:00
71	32	71	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-21 16:35:00
72	11	72	1500.00	0.00	1500.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-21 18:03:00
73	49	73	1200.00	0.00	1200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-22 11:26:00
74	18	74	2200.00	0.00	2200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-22 13:22:00
75	10	75	2400.00	2400.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	9	2400.00	0.0	2	2026-11-22 14:48:00
105	45	105	200.00	0.00	200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-29 11:45:00
76	32	76	200.00	30.00	170.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-22 15:58:00
118	26	118	3400.00	510.00	2890.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-12-01 13:01:00
77	17	77	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-22 16:58:00
106	12	106	200.00	200.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	11	200.00	0.0	6	2026-11-29 13:22:00
78	19	78	2200.00	0.00	2200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-22 18:29:00
137	59	137	3700.00	0.00	3700.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-12-06 15:00:00
79	32	79	2000.00	200.00	1800.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-22 20:03:00
107	61	107	2500.00	0.00	2500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-29 14:07:00
80	57	80	2500.00	0.00	2500.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-23 11:55:00
122	19	122	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-12-03 12:06:00
108	13	108	2500.00	2500.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	12	2500.00	0.0	2	2026-11-29 14:58:00
81	21	81	4120.00	0.00	4120.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-23 14:21:00
82	15	82	1200.00	0.00	1200.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-23 14:12:00
123	63	123	1200.00	180.00	1020.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-12-03 12:36:00
109	48	109	2700.00	0.00	2700.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-29 17:56:00
83	5	83	1200.00	1200.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	4	1200.00	0.0	2	2026-11-23 15:16:00
84	22	84	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-23 16:35:00
110	42	110	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-29 18:27:00
85	46	85	200.00	0.00	200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-23 18:33:00
86	12	86	800.00	800.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	11	720.00	0.0	3	2026-11-24 12:34:00
111	12	111	2200.00	2200.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	11	2200.00	0.0	6	2026-11-29 19:18:00
87	8	87	2500.00	2500.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	7	2500.00	0.0	3	2026-11-24 13:17:00
124	23	124	2390.00	0.00	2390.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-12-03 14:21:00
112	12	112	2500.00	2500.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	11	2500.00	0.0	3	2026-11-29 20:59:00
88	43	88	3090.00	0.00	3090.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-24 14:03:00
130	39	130	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-12-05 14:47:00
101	34	101	4390.00	658.50	3731.50	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-28 16:08:00
113	2	113	800.00	800.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	1	800.00	0.0	3	2026-11-29 22:40:00
102	41	102	1500.00	0.00	1500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-28 16:56:00
103	28	103	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-28 18:24:00
114	30	114	600.00	90.00	510.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-30 12:08:00
104	9	104	2000.00	2000.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	8	2000.00	0.0	3	2026-11-28 20:16:00
131	11	131	1400.00	210.00	1190.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-12-05 16:18:00
115	44	115	600.00	0.00	600.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-30 13:17:00
116	1	116	2800.00	0.00	2800.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-11-30 14:47:00
132	48	132	200.00	0.00	200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-12-05 16:47:00
117	46	117	1590.00	0.00	1590.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-30 15:29:00
133	58	133	4700.00	0.00	4700.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-12-05 19:04:00
134	18	134	1200.00	120.00	1080.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-12-05 19:44:00
136	18	136	600.00	0.00	600.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-12-06 13:37:00
127	42	127	200.00	0.00	200.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-12-04 14:16:00
89	58	89	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-24 15:55:00
90	55	90	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-26 11:58:00
128	54	128	1500.00	0.00	1500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-12-05 12:25:00
91	43	91	3300.00	0.00	3300.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-26 14:13:00
92	24	92	1320.00	0.00	1320.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-26 14:54:00
129	20	129	2000.00	200.00	1800.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-12-05 14:08:00
93	46	93	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	4	2026-11-26 16:03:00
94	60	94	1500.00	0.00	1500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-11-26 16:56:00
135	48	135	1500.00	0.00	1500.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-12-06 11:15:00
95	30	95	800.00	80.00	720.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-27 12:40:00
138	18	138	200.00	0.00	200.00	\N	IN_SERVICE	\N	\N	\N	\N	0.00	0.0	\N	2026-12-06 10:51:21.769
96	2	96	2500.00	2500.00	0.00	VOUCHER	VOIDED	2026-12-06 11:12:20.771853	2	คิดเงินผิดรายการ	1	2500.00	0.0	6	2026-11-27 13:24:00
139	28	139	1700.00	0.00	1700.00	\N	IN_SERVICE	\N	\N	\N	\N	0.00	0.0	\N	2026-12-06 10:23:21.788
97	48	97	3000.00	0.00	3000.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-27 15:54:00
98	20	98	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-28 11:36:00
140	46	140	2700.00	0.00	2700.00	\N	IN_SERVICE	\N	\N	\N	\N	0.00	0.0	\N	2026-12-06 10:07:21.809
99	59	99	2200.00	220.00	1980.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-11-28 12:49:00
100	45	100	2500.00	375.00	2125.00	TRANSFER	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-11-28 13:48:00
119	4	119	720.00	720.00	0.00	VOUCHER	COMPLETED	\N	\N	\N	3	612.00	0.0	5	2026-12-01 13:10:00
120	63	120	3090.00	0.00	3090.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	6	2026-12-01 14:43:00
121	25	121	200.00	0.00	200.00	CASH	COMPLETED	\N	\N	\N	\N	0.00	0.0	5	2026-12-01 15:33:00
125	1	125	2500.00	0.00	2500.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	2	2026-12-04 12:13:00
126	31	126	600.00	0.00	600.00	PROMPTPAY	COMPLETED	\N	\N	\N	\N	0.00	0.0	3	2026-12-04 12:42:00
\.


--
-- Data for Name: preset_items; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.preset_items (preset_item_id, preset_id, product_id, quantity_used, unit) FROM stdin;
1	1	1	10.00	ml
2	1	2	15.00	ml
3	1	3	5.00	ml
4	1	4	1.00	หลอด
5	2	5	30.00	ml
6	2	6	20.00	ml
7	2	7	10.00	ml
8	3	8	25.00	ml
9	3	9	15.00	ml
10	3	10	5.00	ml
11	4	4	1.00	หลอด
12	4	3	5.00	ml
13	5	11	40.00	g
14	5	2	40.00	ml
15	5	16	20.00	แผ่น
16	5	15	3.00	ml
17	6	12	30.00	ml
18	6	2	30.00	ml
19	6	3	5.00	ml
20	7	3	8.00	ml
21	7	15	2.00	ml
\.


--
-- Data for Name: presets; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.presets (preset_id, preset_name, service_id, description, is_active, created_by, created_at) FROM stdin;
1	Preset A — ทำสีแฟชั่น	1	สูตรทำสีแฟชั่นสำหรับผมปกติ	t	1	2026-12-06 11:12:17.415083
2	Preset B — ยืดเคราติน	2	สูตรยืดเคราตินมาตรฐาน	t	1	2026-12-06 11:12:17.415083
3	Preset C — ดัดธรรมชาติ	3	สูตรดัดผมธรรมชาติทั่วไป	t	1	2026-12-06 11:12:17.415083
4	ทรีทเม้นท์บำรุง	5	ทรีทเม้นท์ 1 หลอด + แชมพู	t	1	2026-12-06 11:12:17.415083
5	Preset D — ไฮไลท์	6	ฟอกสี + ไฮไลท์	t	1	2026-12-06 11:12:17.599426
6	Preset E — ปิดผมขาว	7	สีปิดผมขาว 1 หลอด	t	1	2026-12-06 11:12:17.599426
7	สระไดร์	8	แชมพู + เซรั่ม	t	1	2026-12-06 11:12:17.599426
\.


--
-- Data for Name: product_categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.product_categories (category_id, category_name) FROM stdin;
1	เคมีทำสี
2	เคมียืด/ดัด
3	แชมพู/ครีมนวด
4	ทรีทเม้นท์
\.


--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.products (product_id, barcode, product_name, category_id, unit, pack_unit, pack_size, price, cost_price, current_stock, min_stock_level) FROM stdin;
13	\N	แชมพูขายปลีก 300ml	3	ขวด	ลัง	12	390.00	180.00	0.00	6.00
14	\N	ทรีทเม้นท์ขายปลีก	4	กระปุก	ลัง	12	590.00	260.00	4.00	4.00
8	\N	ครีมดัด	2	ml	ขวด	500	0.00	400.00	30.00	60.00
9	\N	น้ำยาล้างดัด	2	ml	ขวด	1000	0.00	300.00	720.00	100.00
10	\N	คอนดิชั่นเนอร์	3	ml	ขวด	1000	0.00	280.00	50.00	50.00
11	\N	ผงฟอกสี	1	g	ถุง	500	0.00	450.00	1920.00	100.00
16	\N	ฟอยล์ทำไฮไลท์	1	แผ่น	ม้วน	100	0.00	150.00	960.00	40.00
12	\N	ครีมสีปิดผมขาว	1	ml	หลอด	60	0.00	120.00	10.00	60.00
1	\N	ครีมสีผม	1	ml	หลอด	100	0.00	250.00	1590.00	50.00
2	\N	ออกซิเดน 6%	1	ml	ขวด	1000	0.00	180.00	4335.00	200.00
4	\N	ทรีทเม้นท์แบบหลอด	4	หลอด	กล่อง	12	120.00	60.00	3.00	5.00
5	\N	ครีมยืดเคราติน	2	ml	กระปุก	500	0.00	1200.00	2060.00	100.00
6	\N	ครีมนวดผม	3	ml	แกลลอน	5000	0.00	800.00	3440.00	300.00
7	\N	น้ำยาโกรกยืด	2	ml	ขวด	1000	0.00	350.00	10.00	100.00
3	\N	แชมพูสูตรร้าน	3	ml	แกลลอน	5000	0.00	900.00	8259.00	500.00
15	\N	เซรั่มบำรุงปลายผม	4	ml	ขวด	100	0.00	350.00	480.00	50.00
\.


--
-- Data for Name: promotions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.promotions (promo_id, promo_name, discount_type, discount_value, min_spend, start_date, end_date) FROM stdin;
1	ลด 10% ต้อนรับลูกค้าใหม่	PERCENT	10.00	500.00	2026-12-05 11:12:17.507263	2027-02-04 11:12:17.507263
2	ลด 200 บาท เมื่อครบ 2,000	FIXED	200.00	2000.00	2026-12-05 11:12:17.507263	2027-02-04 11:12:17.507263
3	วันเกิดลด 15%	PERCENT	15.00	0.00	2026-09-07 11:12:17.601547	2027-03-06 11:12:17.601547
4	โปรสงกรานต์ (หมดแล้ว)	FIXED	300.00	1500.00	2026-03-31 11:12:17.601547	2026-04-20 11:12:17.601547
\.


--
-- Data for Name: purchase_order_details; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.purchase_order_details (po_detail_id, po_id, product_id, unit_type, quantity_ordered, unit_cost, subtotal) FROM stdin;
1	1	1	PACK	3	250.00	750.00
2	1	5	PACK	1	1200.00	1200.00
3	2	1	PACK	3	250.00	750.00
4	2	5	PACK	1	1200.00	1200.00
5	3	1	PACK	3	250.00	750.00
6	3	5	PACK	1	1200.00	1200.00
7	4	10	PACK	2	280.00	560.00
8	4	8	PACK	2	400.00	800.00
\.


--
-- Data for Name: purchase_orders; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.purchase_orders (po_id, po_number, supplier_id, total_cost, status, created_by, ordered_date, received_date) FROM stdin;
1	PO-20261206-B9SY	1	1950.00	RECEIVED	2	2026-11-04 11:12:18.237	2026-11-06 11:12:18.237
2	PO-20261206-MPA5	1	1950.00	RECEIVED	2	2026-11-14 11:12:18.237	2026-11-16 11:12:18.237
3	PO-20261206-XYPO	1	1950.00	RECEIVED	2	2026-11-24 11:12:18.237	2026-11-26 11:12:18.237
4	PO-20261206-HTJI	2	1360.00	ORDERED	2	2026-12-06 11:12:21.813519	\N
\.


--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.refresh_tokens (token_id, token_hash, staff_id, customer_id, expires_at, revoked_at) FROM stdin;
1	f6d870ac47357eaa19dafa3aa7043928778f8aff0cf89839e8511e1f2e5b529f	1	\N	2026-12-13 11:12:17.757283	\N
2	ef089332118a7d3b4d4fb13f8aa65507299c90530f81e6c1daad56b6af939f67	2	\N	2026-12-13 11:12:17.858143	\N
3	18e5477adadc2bafc21fb281b8c60b4030c930807cba393c0dcc226bd20bcfe8	3	\N	2026-12-13 11:12:17.952326	\N
4	bd03054dbc124bfce66c4a4953982faf1c245c0fcede0008c1a7827b862980ef	4	\N	2026-12-13 11:12:18.045258	\N
5	b1758b18976c3ab087b6b9bd61f2aea034a7e53a4da2c18cfb6f887d3ba784ed	5	\N	2026-12-13 11:12:18.140432	\N
6	7eff5e0944eecfca4bb8a8f2766dc2531afa2969f70769ed9b8fbecaf214e75f	6	\N	2026-12-13 11:12:18.233777	\N
7	3472680683da7d389d40b8b6c21094a6ab95f4682edb827f4447ece8244ad2ec	1	\N	2026-12-13 11:12:33.4995	\N
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (role_id, role_name) FROM stdin;
1	admin
2	manager
3	staff
\.


--
-- Data for Name: salon_tables; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.salon_tables (table_number, is_reserved, reserved_note, is_active) FROM stdin;
T08	f	\N	t
T06	f	\N	t
T01	f	\N	t
T03	f	\N	t
T02	f	\N	t
T05	f	\N	t
T07	f	\N	t
T04	t	คุณมาลี 15:30 ทำสี	t
\.


--
-- Data for Name: service_categories; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.service_categories (category_id, category_name) FROM stdin;
1	ทำสี
2	ยืด
3	ดัด
4	ตัด/สระ
5	ทรีทเม้นท์
\.


--
-- Data for Name: service_chemical_usages; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.service_chemical_usages (usage_id, history_id, product_id, preset_item_id, quantity_used, unit) FROM stdin;
1	1	3	20	8.00	ml
2	1	15	21	2.00	ml
3	2	5	5	30.00	ml
4	2	6	6	20.00	ml
5	2	7	7	10.00	ml
6	3	5	5	30.00	ml
7	3	6	6	20.00	ml
8	3	7	7	10.00	ml
9	4	3	20	8.00	ml
10	4	15	21	2.00	ml
11	5	8	8	25.00	ml
12	5	9	9	15.00	ml
13	5	10	10	5.00	ml
14	6	3	20	8.00	ml
15	6	15	21	2.00	ml
16	7	1	1	10.00	ml
17	7	2	2	15.00	ml
18	7	3	3	5.00	ml
19	7	4	4	1.00	หลอด
20	8	8	8	25.00	ml
21	8	9	9	15.00	ml
22	8	10	10	5.00	ml
23	9	1	1	10.00	ml
24	9	2	2	15.00	ml
25	9	3	3	5.00	ml
26	9	4	4	1.00	หลอด
27	10	2	18	30.00	ml
28	10	3	19	5.00	ml
29	10	12	17	30.00	ml
30	11	3	20	8.00	ml
31	11	15	21	2.00	ml
32	12	5	5	30.00	ml
33	12	6	6	20.00	ml
34	12	7	7	10.00	ml
35	13	3	12	5.00	ml
36	13	4	11	1.00	หลอด
37	14	3	20	8.00	ml
38	14	15	21	2.00	ml
39	15	3	12	5.00	ml
40	15	4	11	1.00	หลอด
41	16	3	20	8.00	ml
42	16	15	21	2.00	ml
43	17	3	20	8.00	ml
44	17	15	21	2.00	ml
45	18	2	18	30.00	ml
46	18	3	19	5.00	ml
47	18	12	17	30.00	ml
48	19	3	12	5.00	ml
49	19	4	11	1.00	หลอด
50	20	1	1	10.00	ml
51	20	2	2	15.00	ml
52	20	3	3	5.00	ml
53	20	4	4	1.00	หลอด
54	21	5	5	30.00	ml
55	21	6	6	20.00	ml
56	21	7	7	10.00	ml
57	22	3	20	8.00	ml
58	22	15	21	2.00	ml
59	23	3	12	5.00	ml
60	23	4	11	1.00	หลอด
61	24	8	8	25.00	ml
62	24	9	9	15.00	ml
63	24	10	10	5.00	ml
64	25	2	18	30.00	ml
65	25	3	19	5.00	ml
66	25	12	17	30.00	ml
67	26	3	20	8.00	ml
68	26	15	21	2.00	ml
69	27	2	14	40.00	ml
70	27	11	13	40.00	g
71	27	15	16	3.00	ml
72	27	16	15	20.00	แผ่น
73	28	2	18	30.00	ml
74	28	3	19	5.00	ml
75	28	12	17	30.00	ml
76	29	3	12	5.00	ml
77	29	4	11	1.00	หลอด
78	30	3	12	5.00	ml
79	30	4	11	1.00	หลอด
80	31	5	5	30.00	ml
81	31	6	6	20.00	ml
82	31	7	7	10.00	ml
83	32	5	5	30.00	ml
84	32	6	6	20.00	ml
85	32	7	7	10.00	ml
86	33	2	18	30.00	ml
87	33	3	19	5.00	ml
88	33	12	17	30.00	ml
89	34	3	20	8.00	ml
90	34	15	21	2.00	ml
91	35	3	12	5.00	ml
92	35	4	11	1.00	หลอด
93	36	1	1	10.00	ml
94	36	2	2	15.00	ml
95	36	3	3	5.00	ml
96	36	4	4	1.00	หลอด
97	37	2	18	30.00	ml
98	37	3	19	5.00	ml
99	37	12	17	30.00	ml
100	38	3	12	5.00	ml
101	38	4	11	1.00	หลอด
102	39	3	12	5.00	ml
103	39	4	11	1.00	หลอด
104	40	3	12	5.00	ml
105	40	4	11	1.00	หลอด
106	41	3	20	8.00	ml
107	41	15	21	2.00	ml
108	42	1	1	10.00	ml
109	42	2	2	15.00	ml
110	42	3	3	5.00	ml
111	42	4	4	1.00	หลอด
112	43	8	8	25.00	ml
113	43	9	9	15.00	ml
114	43	10	10	5.00	ml
115	44	3	20	8.00	ml
116	44	15	21	2.00	ml
117	45	1	1	10.00	ml
118	45	2	2	15.00	ml
119	45	3	3	5.00	ml
120	45	4	4	1.00	หลอด
121	46	2	18	30.00	ml
122	46	3	19	5.00	ml
123	46	12	17	30.00	ml
124	47	3	12	5.00	ml
125	47	4	11	1.00	หลอด
126	48	3	12	5.00	ml
127	48	4	11	1.00	หลอด
128	49	2	18	30.00	ml
129	49	3	19	5.00	ml
130	49	12	17	30.00	ml
131	50	5	5	30.00	ml
132	50	6	6	20.00	ml
133	50	7	7	10.00	ml
134	51	3	12	5.00	ml
135	51	4	11	1.00	หลอด
136	52	5	5	30.00	ml
137	52	6	6	20.00	ml
138	52	7	7	10.00	ml
139	53	2	18	30.00	ml
140	53	3	19	5.00	ml
141	53	12	17	30.00	ml
142	54	3	20	8.00	ml
143	54	15	21	2.00	ml
144	55	2	18	30.00	ml
145	55	3	19	5.00	ml
146	55	12	17	30.00	ml
147	56	2	18	30.00	ml
148	56	3	19	5.00	ml
149	56	12	17	30.00	ml
150	57	3	20	8.00	ml
151	57	15	21	2.00	ml
152	58	3	20	8.00	ml
153	58	15	21	2.00	ml
154	59	1	1	10.00	ml
155	59	2	2	15.00	ml
156	59	3	3	5.00	ml
157	59	4	4	1.00	หลอด
158	60	2	14	40.00	ml
159	60	11	13	40.00	g
160	60	15	16	3.00	ml
161	60	16	15	20.00	แผ่น
162	61	1	1	10.00	ml
163	61	2	2	15.00	ml
164	61	3	3	5.00	ml
165	61	4	4	1.00	หลอด
166	62	2	14	40.00	ml
167	62	11	13	40.00	g
168	62	15	16	3.00	ml
169	62	16	15	20.00	แผ่น
170	63	3	20	8.00	ml
171	63	15	21	2.00	ml
172	64	2	14	40.00	ml
173	64	11	13	40.00	g
174	64	15	16	3.00	ml
175	64	16	15	20.00	แผ่น
176	65	1	1	10.00	ml
177	65	2	2	15.00	ml
178	65	3	3	5.00	ml
179	65	4	4	1.00	หลอด
180	66	1	1	10.00	ml
181	66	2	2	15.00	ml
182	66	3	3	5.00	ml
183	66	4	4	1.00	หลอด
184	67	8	8	25.00	ml
185	67	9	9	15.00	ml
186	67	10	10	5.00	ml
187	68	8	8	25.00	ml
188	68	9	9	15.00	ml
189	68	10	10	5.00	ml
190	69	2	18	30.00	ml
191	69	3	19	5.00	ml
192	69	12	17	30.00	ml
193	70	3	12	5.00	ml
194	70	4	11	1.00	หลอด
195	71	5	5	30.00	ml
196	71	6	6	20.00	ml
197	71	7	7	10.00	ml
198	72	5	5	30.00	ml
199	72	6	6	20.00	ml
200	72	7	7	10.00	ml
201	73	3	20	8.00	ml
202	73	15	21	2.00	ml
203	74	3	20	8.00	ml
204	74	15	21	2.00	ml
205	75	3	20	8.00	ml
206	75	15	21	2.00	ml
207	76	3	20	8.00	ml
208	76	15	21	2.00	ml
209	77	3	20	8.00	ml
210	77	15	21	2.00	ml
211	78	2	18	30.00	ml
212	78	3	19	5.00	ml
213	78	12	17	30.00	ml
214	79	2	18	30.00	ml
215	79	3	19	5.00	ml
216	79	12	17	30.00	ml
217	80	2	18	30.00	ml
218	80	3	19	5.00	ml
219	80	12	17	30.00	ml
220	81	2	18	30.00	ml
221	81	3	19	5.00	ml
222	81	12	17	30.00	ml
223	82	2	18	30.00	ml
224	82	3	19	5.00	ml
225	82	12	17	30.00	ml
226	83	1	1	10.00	ml
227	83	2	2	15.00	ml
228	83	3	3	5.00	ml
229	83	4	4	1.00	หลอด
230	84	3	12	5.00	ml
231	84	4	11	1.00	หลอด
232	85	3	12	5.00	ml
233	85	4	11	1.00	หลอด
234	86	3	12	5.00	ml
235	86	4	11	1.00	หลอด
236	87	3	20	8.00	ml
237	87	15	21	2.00	ml
238	88	1	1	10.00	ml
239	88	2	2	15.00	ml
240	88	3	3	5.00	ml
241	88	4	4	1.00	หลอด
242	89	2	18	30.00	ml
243	89	3	19	5.00	ml
244	89	12	17	30.00	ml
245	90	2	14	40.00	ml
246	90	11	13	40.00	g
247	90	15	16	3.00	ml
248	90	16	15	20.00	แผ่น
249	91	2	18	30.00	ml
250	91	3	19	5.00	ml
251	91	12	17	30.00	ml
252	92	2	18	30.00	ml
253	92	3	19	5.00	ml
254	92	12	17	30.00	ml
255	93	3	20	8.00	ml
256	93	15	21	2.00	ml
257	94	5	5	30.00	ml
258	94	6	6	20.00	ml
259	94	7	7	10.00	ml
260	95	2	14	40.00	ml
261	95	11	13	40.00	g
262	95	15	16	3.00	ml
263	95	16	15	20.00	แผ่น
264	96	8	8	25.00	ml
265	96	9	9	15.00	ml
266	96	10	10	5.00	ml
267	97	3	20	8.00	ml
268	97	15	21	2.00	ml
269	98	5	5	30.00	ml
270	98	6	6	20.00	ml
271	98	7	7	10.00	ml
272	99	1	1	10.00	ml
273	99	2	2	15.00	ml
274	99	3	3	5.00	ml
275	99	4	4	1.00	หลอด
276	100	5	5	30.00	ml
277	100	6	6	20.00	ml
278	100	7	7	10.00	ml
279	101	2	18	30.00	ml
280	101	3	19	5.00	ml
281	101	12	17	30.00	ml
282	102	2	18	30.00	ml
283	102	3	19	5.00	ml
284	102	12	17	30.00	ml
285	103	5	5	30.00	ml
286	103	6	6	20.00	ml
287	103	7	7	10.00	ml
288	104	3	20	8.00	ml
289	104	15	21	2.00	ml
290	105	3	20	8.00	ml
291	105	15	21	2.00	ml
292	106	3	12	5.00	ml
293	106	4	11	1.00	หลอด
294	107	5	5	30.00	ml
295	107	6	6	20.00	ml
296	107	7	7	10.00	ml
297	108	5	5	30.00	ml
298	108	6	6	20.00	ml
299	108	7	7	10.00	ml
345	124	2	14	40.00	ml
346	124	11	13	40.00	g
300	109	3	20	8.00	ml
301	109	15	21	2.00	ml
302	110	5	5	30.00	ml
303	110	6	6	20.00	ml
304	110	7	7	10.00	ml
305	111	1	1	10.00	ml
306	111	2	2	15.00	ml
307	111	3	3	5.00	ml
308	111	4	4	1.00	หลอด
309	112	8	8	25.00	ml
310	112	9	9	15.00	ml
311	112	10	10	5.00	ml
312	113	2	18	30.00	ml
313	113	3	19	5.00	ml
314	113	12	17	30.00	ml
315	114	3	12	5.00	ml
316	114	4	11	1.00	หลอด
317	115	1	1	10.00	ml
318	115	2	2	15.00	ml
319	115	3	3	5.00	ml
320	115	4	4	1.00	หลอด
321	116	3	12	5.00	ml
322	116	4	11	1.00	หลอด
323	117	3	20	8.00	ml
324	117	15	21	2.00	ml
325	118	5	5	30.00	ml
326	118	6	6	20.00	ml
327	118	7	7	10.00	ml
328	119	1	1	10.00	ml
329	119	2	2	15.00	ml
330	119	3	3	5.00	ml
331	119	4	4	1.00	หลอด
332	120	1	1	10.00	ml
333	120	2	2	15.00	ml
334	120	3	3	5.00	ml
335	120	4	4	1.00	หลอด
336	121	3	12	5.00	ml
337	121	4	11	1.00	หลอด
338	122	2	14	40.00	ml
339	122	11	13	40.00	g
340	122	15	16	3.00	ml
341	122	16	15	20.00	แผ่น
342	123	5	5	30.00	ml
343	123	6	6	20.00	ml
344	123	7	7	10.00	ml
411	148	3	12	5.00	ml
412	148	4	11	1.00	หลอด
413	149	5	5	30.00	ml
414	149	6	6	20.00	ml
415	149	7	7	10.00	ml
416	150	3	20	8.00	ml
417	150	15	21	2.00	ml
426	154	5	5	30.00	ml
427	154	6	6	20.00	ml
428	154	7	7	10.00	ml
429	155	3	12	5.00	ml
430	155	4	11	1.00	หลอด
431	156	3	20	8.00	ml
432	156	15	21	2.00	ml
433	157	1	1	10.00	ml
434	157	2	2	15.00	ml
435	157	3	3	5.00	ml
436	157	4	4	1.00	หลอด
437	158	3	20	8.00	ml
438	158	15	21	2.00	ml
439	159	8	8	25.00	ml
440	159	9	9	15.00	ml
441	159	10	10	5.00	ml
461	167	1	1	10.00	ml
462	167	2	2	15.00	ml
463	167	3	3	5.00	ml
464	167	4	4	1.00	หลอด
473	171	3	20	8.00	ml
474	171	15	21	2.00	ml
475	172	3	20	8.00	ml
476	172	15	21	2.00	ml
477	173	1	1	10.00	ml
478	173	2	2	15.00	ml
479	173	3	3	5.00	ml
480	173	4	4	1.00	หลอด
481	174	5	5	30.00	ml
482	174	6	6	20.00	ml
483	174	7	7	10.00	ml
484	175	3	20	8.00	ml
485	175	15	21	2.00	ml
347	124	15	16	3.00	ml
348	124	16	15	20.00	แผ่น
349	125	8	8	25.00	ml
350	125	9	9	15.00	ml
351	125	10	10	5.00	ml
352	126	1	1	10.00	ml
353	126	2	2	15.00	ml
354	126	3	3	5.00	ml
355	126	4	4	1.00	หลอด
356	127	3	12	5.00	ml
357	127	4	11	1.00	หลอด
358	128	3	20	8.00	ml
359	128	15	21	2.00	ml
360	129	8	8	25.00	ml
361	129	9	9	15.00	ml
362	129	10	10	5.00	ml
363	130	3	20	8.00	ml
364	130	15	21	2.00	ml
365	131	3	20	8.00	ml
366	131	15	21	2.00	ml
367	132	5	5	30.00	ml
368	132	6	6	20.00	ml
369	132	7	7	10.00	ml
370	133	5	5	30.00	ml
371	133	6	6	20.00	ml
372	133	7	7	10.00	ml
373	134	5	5	30.00	ml
374	134	6	6	20.00	ml
375	134	7	7	10.00	ml
376	135	3	20	8.00	ml
377	135	15	21	2.00	ml
378	136	3	12	5.00	ml
379	136	4	11	1.00	หลอด
380	137	2	14	40.00	ml
381	137	11	13	40.00	g
382	137	15	16	3.00	ml
383	137	16	15	20.00	แผ่น
384	138	5	5	30.00	ml
385	138	6	6	20.00	ml
386	138	7	7	10.00	ml
387	139	3	12	5.00	ml
388	139	4	11	1.00	หลอด
389	140	3	20	8.00	ml
390	140	15	21	2.00	ml
391	141	3	12	5.00	ml
392	141	4	11	1.00	หลอด
393	142	3	12	5.00	ml
394	142	4	11	1.00	หลอด
395	143	2	14	40.00	ml
396	143	11	13	40.00	g
397	143	15	16	3.00	ml
398	143	16	15	20.00	แผ่น
399	144	3	12	5.00	ml
400	144	4	11	1.00	หลอด
401	145	2	18	30.00	ml
402	145	3	19	5.00	ml
403	145	12	17	30.00	ml
404	146	2	18	30.00	ml
405	146	3	19	5.00	ml
406	146	12	17	30.00	ml
407	147	2	14	40.00	ml
408	147	11	13	40.00	g
409	147	15	16	3.00	ml
410	147	16	15	20.00	แผ่น
418	151	3	12	5.00	ml
419	151	4	11	1.00	หลอด
420	152	2	18	30.00	ml
421	152	3	19	5.00	ml
422	152	12	17	30.00	ml
423	153	8	8	25.00	ml
424	153	9	9	15.00	ml
425	153	10	10	5.00	ml
442	160	3	20	8.00	ml
443	160	15	21	2.00	ml
444	161	2	18	30.00	ml
445	161	3	19	5.00	ml
446	161	12	17	30.00	ml
447	162	3	20	8.00	ml
448	162	15	21	2.00	ml
449	163	3	20	8.00	ml
450	163	15	21	2.00	ml
451	164	2	14	40.00	ml
452	164	11	13	40.00	g
453	164	15	16	3.00	ml
454	164	16	15	20.00	แผ่น
455	165	5	5	30.00	ml
456	165	6	6	20.00	ml
457	165	7	7	10.00	ml
458	166	2	18	30.00	ml
459	166	3	19	5.00	ml
460	166	12	17	30.00	ml
465	168	3	12	5.00	ml
466	168	4	11	1.00	หลอด
467	169	2	18	30.00	ml
468	169	3	19	5.00	ml
469	169	12	17	30.00	ml
470	170	5	5	30.00	ml
471	170	6	6	20.00	ml
472	170	7	7	10.00	ml
\.


--
-- Data for Name: service_history; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.service_history (history_id, customer_id, order_detail_id, staff_id, preset_id, session_id, formula_notes, hair_condition, before_photo_url, after_photo_url, created_at) FROM stdin;
16	32	20	4	7	12	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-07 18:02:00
1	10	1	5	7	1	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-06 10:27:00
2	10	2	5	2	1	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-06 10:27:00
10	17	13	6	6	7	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	หนังศีรษะมัน	\N	\N	2026-11-07 12:02:00
3	26	3	2	2	2	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมสุขภาพดี	\N	\N	2026-11-06 11:41:00
4	26	4	2	7	2	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-06 11:41:00
11	17	14	6	7	7	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-07 12:02:00
5	24	5	6	3	3	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-06 13:02:00
6	9	7	5	7	4	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	หนังศีรษะมัน	\N	\N	2026-11-06 14:14:00
22	20	27	3	7	17	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-08 12:51:00
7	16	9	2	1	5	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-06 15:23:00
12	51	16	4	2	8	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-07 13:02:00
8	36	11	2	3	6	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-07 10:29:00
9	36	12	2	1	6	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-07 10:29:00
17	33	21	5	7	13	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-07 19:17:00
13	57	17	2	4	9	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมหนา ชี้ฟู	\N	\N	2026-11-07 14:35:00
14	19	18	4	7	10	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-07 15:32:00
15	22	19	6	4	11	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-07 16:48:00
18	29	22	5	6	14	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-07 20:30:00
20	53	25	5	1	16	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-08 11:53:00
19	8	24	6	4	15	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-08 10:28:00
21	53	26	5	2	16	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	หนังศีรษะมัน	\N	\N	2026-11-08 11:53:00
24	1	30	4	3	19	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-08 15:35:00
23	2	28	2	4	18	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-08 14:33:00
27	57	33	4	5	21	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	หนังศีรษะมัน	\N	\N	2026-11-08 18:06:00
25	30	31	5	6	20	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-08 16:54:00
26	30	32	5	7	20	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-08 16:54:00
109	58	122	2	7	89	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-24 14:23:00
46	23	54	3	6	38	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-13 14:27:00
28	32	34	4	6	22	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมสุขภาพดี	\N	\N	2026-11-09 10:50:00
37	30	44	6	6	30	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมสุขภาพดี	\N	\N	2026-11-12 10:35:00
29	57	35	6	4	23	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-09 11:49:00
30	24	36	2	4	24	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-09 13:15:00
43	51	50	6	3	35	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-13 10:24:00
31	22	37	5	2	25	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-09 14:26:00
38	8	45	4	4	31	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-12 11:59:00
32	62	38	3	2	26	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-10 10:26:00
33	46	39	5	6	27	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-10 11:54:00
34	8	40	5	7	28	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-10 13:19:00
39	59	46	4	4	32	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-12 13:05:00
35	41	42	2	4	29	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-10 14:07:00
36	41	43	2	1	29	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-10 14:07:00
44	12	51	4	7	36	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-13 11:38:00
40	55	47	3	4	33	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-12 14:34:00
41	55	48	3	7	33	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-12 14:34:00
42	29	49	2	1	34	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-12 15:34:00
50	49	59	5	2	42	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-14 14:28:00
45	27	53	5	1	37	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมแห้ง ปลายแตก	\N	\N	2026-11-13 13:17:00
49	2	58	2	6	41	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-14 12:59:00
47	1	55	3	4	39	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมหนา ชี้ฟู	\N	\N	2026-11-14 10:47:00
48	39	56	6	4	40	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-14 11:59:00
51	60	60	5	4	43	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-14 15:42:00
52	16	61	4	2	44	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	หนังศีรษะมัน	\N	\N	2026-11-14 16:54:00
53	26	62	6	6	45	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-15 10:23:00
54	27	64	5	7	46	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	หนังศีรษะมัน	\N	\N	2026-11-15 12:01:00
63	55	74	4	7	53	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-16 12:58:00
55	27	65	5	6	46	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-15 12:01:00
56	13	66	6	6	47	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมสุขภาพดี	\N	\N	2026-11-15 13:13:00
75	47	86	4	7	63	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-20 11:51:00
64	4	75	5	5	54	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมหนา ชี้ฟู	\N	\N	2026-11-16 14:15:00
57	62	67	5	7	48	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-15 14:19:00
58	62	68	5	7	48	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-15 14:19:00
59	30	70	4	1	49	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-15 15:35:00
69	43	80	5	6	58	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-17 14:18:00
60	34	71	3	5	50	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมหนา ชี้ฟู	\N	\N	2026-11-15 16:56:00
65	59	76	6	1	55	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-17 10:34:00
61	32	72	5	1	51	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-16 10:36:00
62	18	73	3	5	52	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมสุขภาพดี	\N	\N	2026-11-16 11:57:00
73	53	84	2	7	61	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-19 13:09:00
66	1	77	5	1	56	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-17 11:42:00
70	19	81	3	4	59	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-19 10:48:00
67	56	78	4	3	57	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-17 13:02:00
68	56	79	4	3	57	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-17 13:02:00
72	53	83	2	2	61	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-19 13:09:00
71	36	82	4	2	60	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-19 12:02:00
74	6	85	4	7	62	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-20 10:38:00
76	37	87	6	7	64	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-20 12:55:00
77	1	88	2	7	65	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-20 14:31:00
78	1	89	2	6	65	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	หนังศีรษะมัน	\N	\N	2026-11-20 14:31:00
79	8	90	3	6	66	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-20 15:35:00
110	55	123	3	2	90	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-26 10:39:00
80	8	91	3	6	66	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-20 15:35:00
89	49	100	3	6	73	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมสุขภาพดี	\N	\N	2026-11-22 10:21:00
81	33	92	6	6	67	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-21 10:22:00
98	57	109	3	2	80	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-23 10:34:00
82	51	93	3	6	68	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-21 11:37:00
83	51	94	3	1	68	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-21 11:37:00
90	18	101	2	5	74	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมสุขภาพดี	\N	\N	2026-11-22 11:58:00
84	48	95	2	4	69	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-21 12:50:00
85	48	96	2	4	69	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมหนา ชี้ฟู	\N	\N	2026-11-21 12:50:00
95	19	106	3	5	78	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-22 17:05:00
86	63	97	3	4	70	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-21 14:12:00
87	32	98	4	7	71	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-21 15:40:00
88	11	99	6	1	72	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-21 17:01:00
91	10	102	2	6	75	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	หนังศีรษะมัน	\N	\N	2026-11-22 12:56:00
92	10	103	2	6	75	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมสุขภาพดี	\N	\N	2026-11-22 12:56:00
93	32	104	5	7	76	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-22 14:20:00
94	17	105	3	2	77	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-22 15:22:00
96	32	107	3	3	79	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-22 17:57:00
97	32	108	3	7	79	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมหนา ชี้ฟู	\N	\N	2026-11-22 17:57:00
101	15	113	3	6	82	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-23 13:06:00
99	21	110	3	1	81	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-23 12:00:00
100	21	111	3	2	81	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	หนังศีรษะมัน	\N	\N	2026-11-23 12:00:00
102	5	114	2	6	83	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-23 14:06:00
103	22	115	6	2	84	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมสุขภาพดี	\N	\N	2026-11-23 15:27:00
104	46	116	6	7	85	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-23 16:59:00
105	12	117	3	7	86	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-24 10:37:00
106	12	118	3	4	86	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมแห้ง ปลายแตก	\N	\N	2026-11-24 10:37:00
107	8	119	3	2	87	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-24 11:37:00
130	45	145	6	7	105	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-29 10:49:00
108	43	120	6	2	88	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	หนังศีรษะมัน	\N	\N	2026-11-24 12:51:00
136	42	151	6	4	110	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-29 16:47:00
124	34	138	5	5	101	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมสุขภาพดี	\N	\N	2026-11-28 14:11:00
125	34	139	5	3	101	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	หนังศีรษะมัน	\N	\N	2026-11-28 14:11:00
131	12	146	6	7	106	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	หนังศีรษะมัน	\N	\N	2026-11-29 11:59:00
126	41	141	6	1	102	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-28 15:28:00
127	28	142	4	4	103	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-28 16:44:00
132	61	147	2	2	107	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-29 12:53:00
128	9	143	3	7	104	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-28 17:54:00
129	9	144	3	3	104	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	หนังศีรษะมัน	\N	\N	2026-11-28 17:54:00
140	2	155	3	7	113	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-29 20:31:00
133	13	148	2	2	108	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-29 14:08:00
137	12	152	6	5	111	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-11-29 18:02:00
134	48	149	6	2	109	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-29 15:46:00
135	48	150	6	7	109	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-11-29 15:46:00
139	2	154	3	4	113	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-29 20:31:00
138	12	153	3	2	112	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-29 19:20:00
142	44	157	2	4	115	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมแห้ง ปลายแตก	\N	\N	2026-11-30 11:49:00
141	30	156	2	4	114	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมแห้ง ปลายแตก	\N	\N	2026-11-30 10:45:00
145	46	160	3	6	117	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	หนังศีรษะมัน	\N	\N	2026-11-30 14:16:00
144	1	159	6	4	116	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมหนา ชี้ฟู	\N	\N	2026-11-30 12:53:00
143	1	158	6	5	116	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-30 12:53:00
146	26	162	3	6	118	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-12-01 10:50:00
120	48	134	2	1	97	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-27 13:15:00
111	43	124	4	1	91	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมหนา ชี้ฟู	\N	\N	2026-11-26 11:49:00
112	43	125	4	3	91	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมแห้ง ปลายแตก	\N	\N	2026-11-26 11:49:00
119	48	133	2	1	97	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-27 13:15:00
113	24	126	3	6	92	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-11-26 13:15:00
114	46	128	4	4	93	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-26 14:25:00
149	63	166	6	2	120	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-12-01 13:18:00
115	60	129	3	1	94	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-11-26 15:25:00
121	20	135	2	4	98	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-28 10:40:00
116	30	130	5	4	95	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	หนังศีรษะมัน	\N	\N	2026-11-27 10:44:00
117	30	131	5	7	95	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-11-27 10:44:00
118	2	132	6	2	96	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมสุขภาพดี	\N	\N	2026-11-27 12:00:00
156	42	175	6	7	127	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมหนา ชี้ฟู	\N	\N	2026-12-04 13:08:00
122	59	136	5	5	99	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมหนา ชี้ฟู	\N	\N	2026-11-28 11:57:00
150	25	168	5	7	121	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-12-01 14:19:00
123	45	137	2	2	100	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	หนังศีรษะมัน	\N	\N	2026-11-28 12:57:00
148	4	164	5	4	119	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-12-01 11:48:00
154	1	173	2	2	125	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-12-04 10:48:00
155	31	174	3	4	126	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-12-04 11:47:00
157	54	176	3	1	128	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-12-05 10:49:00
158	20	177	5	7	129	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-12-05 11:48:00
159	20	178	5	3	129	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-12-05 11:48:00
167	48	186	6	1	135	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-12-06 10:23:00
171	18	190	4	7	138	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	หนังศีรษะมัน	\N	\N	2026-12-06 11:11:21.769
172	28	191	6	7	139	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมสุขภาพดี	\N	\N	2026-12-06 10:43:21.788
147	26	163	3	5	118	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมแห้ง ปลายแตก	\N	\N	2026-12-01 10:50:00
151	19	169	5	4	122	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-12-03 10:45:00
166	18	185	2	6	134	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	หนังศีรษะมัน	\N	\N	2026-12-05 18:10:00
152	63	170	4	6	123	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมสุขภาพดี	\N	\N	2026-12-03 11:45:00
153	23	171	2	3	124	Preset C — ดัดธรรมชาติ: ครีมดัด 25 ml, น้ำยาล้างดัด 15 ml, คอนดิชั่นเนอร์ 5 ml	ผมสุขภาพดี	\N	\N	2026-12-03 12:54:00
160	39	179	4	7	130	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-12-05 13:11:00
168	18	187	3	4	136	ทรีทเม้นท์บำรุง: แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมหนา ชี้ฟู	\N	\N	2026-12-06 12:04:00
161	11	180	6	6	131	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมแห้ง ปลายแตก	\N	\N	2026-12-05 14:05:00
162	11	181	6	7	131	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	หนังศีรษะมัน	\N	\N	2026-12-05 14:05:00
163	48	182	3	7	132	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-12-05 15:46:00
164	58	183	6	5	133	Preset D — ไฮไลท์: ออกซิเดน 6% 40 ml, ผงฟอกสี 40 g, เซรั่มบำรุงปลายผม 3 ml, ฟอยล์ทำไฮไลท์ 20 แผ่น	ผมหนา ชี้ฟู	\N	\N	2026-12-05 16:47:00
165	58	184	6	2	133	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมผ่านการทำสีมาแล้ว 2 ครั้ง	\N	\N	2026-12-05 16:47:00
169	59	188	6	6	137	Preset E — ปิดผมขาว: ออกซิเดน 6% 30 ml, แชมพูสูตรร้าน 5 ml, ครีมสีปิดผมขาว 30 ml	ผมเสียจากการยืดครั้งก่อน	\N	\N	2026-12-06 13:01:00
170	59	189	6	2	137	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมเส้นเล็ก ลีบแบน	\N	\N	2026-12-06 13:01:00
173	28	192	6	1	139	Preset A — ทำสีแฟชั่น: ครีมสีผม 10 ml, ออกซิเดน 6% 15 ml, แชมพูสูตรร้าน 5 ml, ทรีทเม้นท์แบบหลอด 1 หลอด	ผมสุขภาพดี	\N	\N	2026-12-06 10:43:21.788
174	46	193	2	2	140	Preset B — ยืดเคราติน: ครีมยืดเคราติน 30 ml, ครีมนวดผม 20 ml, น้ำยาโกรกยืด 10 ml	ผมสุขภาพดี	\N	\N	2026-12-06 10:27:21.809
175	46	194	2	7	140	สระไดร์: แชมพูสูตรร้าน 8 ml, เซรั่มบำรุงปลายผม 2 ml	ผมแห้ง ปลายแตก	\N	\N	2026-12-06 10:27:21.809
\.


--
-- Data for Name: service_sessions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.service_sessions (session_id, table_number, customer_id, staff_id, order_id, appointment_id, status, opened_at, closed_at) FROM stdin;
24	T03	24	2	24	\N	COMPLETED	2026-11-09 12:55:00	2026-11-09 14:10:00
1	T01	10	5	1	\N	COMPLETED	2026-11-06 10:07:00	2026-11-06 12:57:00
2	T02	26	2	2	\N	COMPLETED	2026-11-06 11:21:00	2026-11-06 14:21:00
3	T03	24	6	3	\N	COMPLETED	2026-11-06 12:42:00	2026-11-06 14:26:00
4	T04	9	5	4	\N	COMPLETED	2026-11-06 13:54:00	2026-11-06 15:19:00
25	T04	22	5	25	\N	COMPLETED	2026-11-09 14:06:00	2026-11-09 16:05:00
5	T05	16	2	5	\N	COMPLETED	2026-11-06 15:03:00	2026-11-06 16:13:00
6	T01	36	2	6	\N	COMPLETED	2026-11-07 10:09:00	2026-11-07 12:24:00
7	T02	17	6	7	\N	COMPLETED	2026-11-07 11:42:00	2026-11-07 13:58:00
8	T03	51	4	8	\N	COMPLETED	2026-11-07 12:42:00	2026-11-07 13:59:00
26	T01	62	3	26	\N	COMPLETED	2026-11-10 10:06:00	2026-11-10 11:44:00
9	T04	57	2	9	\N	COMPLETED	2026-11-07 14:15:00	2026-11-07 15:34:00
10	T05	19	4	10	\N	COMPLETED	2026-11-07 15:12:00	2026-11-07 16:23:00
41	T03	2	2	41	\N	COMPLETED	2026-11-14 12:39:00	2026-11-14 14:11:00
11	T06	22	6	11	\N	COMPLETED	2026-11-07 16:28:00	2026-11-07 17:44:00
12	T07	32	4	12	\N	COMPLETED	2026-11-07 17:42:00	2026-11-07 19:10:00
27	T02	46	5	27	\N	COMPLETED	2026-11-10 11:34:00	2026-11-10 13:16:00
13	T08	33	5	13	\N	COMPLETED	2026-11-07 18:57:00	2026-11-07 20:37:00
14	T01	29	5	14	\N	COMPLETED	2026-11-07 20:10:00	2026-11-07 22:04:00
15	T01	8	6	15	\N	COMPLETED	2026-11-08 10:08:00	2026-11-08 12:04:00
16	T02	53	5	16	\N	COMPLETED	2026-11-08 11:33:00	2026-11-08 14:14:00
28	T03	8	5	28	\N	COMPLETED	2026-11-10 12:59:00	2026-11-10 14:49:00
17	T03	20	3	17	\N	COMPLETED	2026-11-08 12:31:00	2026-11-08 14:11:00
18	T04	2	2	18	\N	COMPLETED	2026-11-08 14:13:00	2026-11-08 16:00:00
19	T05	1	4	19	\N	COMPLETED	2026-11-08 15:15:00	2026-11-08 17:07:00
20	T06	30	5	20	\N	COMPLETED	2026-11-08 16:34:00	2026-11-08 18:55:00
29	T04	41	2	29	\N	COMPLETED	2026-11-10 13:47:00	2026-11-10 16:23:00
21	T07	57	4	21	\N	COMPLETED	2026-11-08 17:46:00	2026-11-08 19:41:00
22	T01	32	4	22	\N	COMPLETED	2026-11-09 10:30:00	2026-11-09 11:49:00
23	T02	57	6	23	\N	COMPLETED	2026-11-09 11:29:00	2026-11-09 13:15:00
30	T01	30	6	30	\N	COMPLETED	2026-11-12 10:15:00	2026-11-12 11:46:00
42	T04	49	5	42	\N	COMPLETED	2026-11-14 14:08:00	2026-11-14 15:21:00
31	T02	8	4	31	\N	COMPLETED	2026-11-12 11:39:00	2026-11-12 13:18:00
32	T03	59	4	32	\N	COMPLETED	2026-11-12 12:45:00	2026-11-12 14:26:00
33	T04	55	3	33	\N	COMPLETED	2026-11-12 14:14:00	2026-11-12 16:46:00
34	T05	29	2	34	\N	COMPLETED	2026-11-12 15:14:00	2026-11-12 17:03:00
43	T05	60	5	43	\N	COMPLETED	2026-11-14 15:22:00	2026-11-14 16:38:00
35	T01	51	6	35	\N	COMPLETED	2026-11-13 10:04:00	2026-11-13 11:39:00
36	T02	12	4	36	\N	COMPLETED	2026-11-13 11:18:00	2026-11-13 12:45:00
53	T03	55	4	53	\N	COMPLETED	2026-11-16 12:38:00	2026-11-16 14:09:00
37	T03	27	5	37	\N	COMPLETED	2026-11-13 12:57:00	2026-11-13 14:32:00
38	T04	23	3	38	\N	COMPLETED	2026-11-13 14:07:00	2026-11-13 15:42:00
44	T06	16	4	44	\N	COMPLETED	2026-11-14 16:34:00	2026-11-14 18:21:00
39	T01	1	3	39	\N	COMPLETED	2026-11-14 10:27:00	2026-11-14 11:49:00
40	T02	39	6	40	\N	COMPLETED	2026-11-14 11:39:00	2026-11-14 13:20:00
45	T01	26	6	45	\N	COMPLETED	2026-11-15 10:03:00	2026-11-15 11:55:00
46	T02	27	5	46	\N	COMPLETED	2026-11-15 11:41:00	2026-11-15 13:57:00
47	T03	13	6	47	\N	COMPLETED	2026-11-15 12:53:00	2026-11-15 14:15:00
54	T04	4	5	54	\N	COMPLETED	2026-11-16 13:55:00	2026-11-16 15:24:00
48	T04	62	5	48	\N	COMPLETED	2026-11-15 13:59:00	2026-11-15 16:57:00
49	T05	30	4	49	\N	COMPLETED	2026-11-15 15:15:00	2026-11-15 17:08:00
61	T03	53	2	61	\N	COMPLETED	2026-11-19 12:49:00	2026-11-19 15:41:00
50	T06	34	3	50	\N	COMPLETED	2026-11-15 16:36:00	2026-11-15 17:53:00
51	T01	32	5	51	\N	COMPLETED	2026-11-16 10:16:00	2026-11-16 11:42:00
55	T01	59	6	55	\N	COMPLETED	2026-11-17 10:14:00	2026-11-17 11:47:00
52	T02	18	3	52	\N	COMPLETED	2026-11-16 11:37:00	2026-11-16 13:00:00
56	T02	1	5	56	\N	COMPLETED	2026-11-17 11:22:00	2026-11-17 13:04:00
57	T03	56	4	57	\N	COMPLETED	2026-11-17 12:42:00	2026-11-17 15:14:00
58	T04	43	5	58	\N	COMPLETED	2026-11-17 13:58:00	2026-11-17 15:23:00
62	T01	6	4	62	\N	COMPLETED	2026-11-20 10:18:00	2026-11-20 12:02:00
59	T01	19	3	59	\N	COMPLETED	2026-11-19 10:28:00	2026-11-19 11:52:00
60	T02	36	4	60	\N	COMPLETED	2026-11-19 11:42:00	2026-11-19 13:41:00
63	T02	47	4	63	\N	COMPLETED	2026-11-20 11:31:00	2026-11-20 12:52:00
67	T01	33	6	67	\N	COMPLETED	2026-11-21 10:02:00	2026-11-21 11:21:00
64	T03	37	6	64	\N	COMPLETED	2026-11-20 12:35:00	2026-11-20 14:20:00
65	T04	1	2	65	\N	COMPLETED	2026-11-20 14:11:00	2026-11-20 16:55:00
66	T05	8	3	66	\N	COMPLETED	2026-11-20 15:15:00	2026-11-20 18:14:00
68	T02	51	3	68	\N	COMPLETED	2026-11-21 11:17:00	2026-11-21 14:05:00
71	T05	32	4	71	\N	COMPLETED	2026-11-21 15:20:00	2026-11-21 16:35:00
69	T03	48	2	69	\N	COMPLETED	2026-11-21 12:30:00	2026-11-21 14:51:00
70	T04	63	3	70	\N	COMPLETED	2026-11-21 13:52:00	2026-11-21 15:35:00
72	T06	11	6	72	\N	COMPLETED	2026-11-21 16:41:00	2026-11-21 18:03:00
73	T01	49	3	73	\N	COMPLETED	2026-11-22 10:01:00	2026-11-22 11:26:00
74	T02	18	2	74	\N	COMPLETED	2026-11-22 11:38:00	2026-11-22 13:22:00
75	T03	10	2	75	\N	COMPLETED	2026-11-22 12:36:00	2026-11-22 14:48:00
76	T04	32	5	76	\N	COMPLETED	2026-11-22 14:00:00	2026-11-22 15:58:00
77	T05	17	3	77	\N	COMPLETED	2026-11-22 15:02:00	2026-11-22 16:58:00
79	T07	32	3	79	\N	COMPLETED	2026-11-22 17:37:00	2026-11-22 20:03:00
78	T06	19	3	78	\N	COMPLETED	2026-11-22 16:45:00	2026-11-22 18:29:00
80	T01	57	3	80	\N	COMPLETED	2026-11-23 10:14:00	2026-11-23 11:55:00
81	T02	21	3	81	\N	COMPLETED	2026-11-23 11:40:00	2026-11-23 14:21:00
82	T03	15	3	82	\N	COMPLETED	2026-11-23 12:46:00	2026-11-23 14:12:00
83	T04	5	2	83	\N	COMPLETED	2026-11-23 13:46:00	2026-11-23 15:16:00
84	T05	22	6	84	\N	COMPLETED	2026-11-23 15:07:00	2026-11-23 16:35:00
85	T06	46	6	85	\N	COMPLETED	2026-11-23 16:39:00	2026-11-23 18:33:00
86	T01	12	3	86	\N	COMPLETED	2026-11-24 10:17:00	2026-11-24 12:34:00
87	T02	8	3	87	\N	COMPLETED	2026-11-24 11:17:00	2026-11-24 13:17:00
88	T03	43	6	88	\N	COMPLETED	2026-11-24 12:31:00	2026-11-24 14:03:00
89	T04	58	2	89	\N	COMPLETED	2026-11-24 14:03:00	2026-11-24 15:55:00
90	T01	55	3	90	\N	COMPLETED	2026-11-26 10:19:00	2026-11-26 11:58:00
91	T02	43	4	91	\N	COMPLETED	2026-11-26 11:29:00	2026-11-26 14:13:00
92	T03	24	3	92	\N	COMPLETED	2026-11-26 12:55:00	2026-11-26 14:54:00
93	T04	46	4	93	\N	COMPLETED	2026-11-26 14:05:00	2026-11-26 16:03:00
94	T05	60	3	94	\N	COMPLETED	2026-11-26 15:05:00	2026-11-26 16:56:00
95	T01	30	5	95	\N	COMPLETED	2026-11-27 10:24:00	2026-11-27 12:40:00
96	T02	2	6	96	\N	COMPLETED	2026-11-27 11:40:00	2026-11-27 13:24:00
97	T03	48	2	97	\N	COMPLETED	2026-11-27 12:55:00	2026-11-27 15:54:00
98	T01	20	2	98	\N	COMPLETED	2026-11-28 10:20:00	2026-11-28 11:36:00
99	T02	59	5	99	\N	COMPLETED	2026-11-28 11:37:00	2026-11-28 12:49:00
100	T03	45	2	100	\N	COMPLETED	2026-11-28 12:37:00	2026-11-28 13:48:00
119	T02	4	5	119	\N	COMPLETED	2026-12-01 11:28:00	2026-12-01 13:10:00
120	T03	63	6	120	\N	COMPLETED	2026-12-01 12:58:00	2026-12-01 14:43:00
121	T04	25	5	121	\N	COMPLETED	2026-12-01 13:59:00	2026-12-01 15:33:00
125	T01	1	2	125	\N	COMPLETED	2026-12-04 10:28:00	2026-12-04 12:13:00
126	T02	31	3	126	\N	COMPLETED	2026-12-04 11:27:00	2026-12-04 12:42:00
127	T03	42	6	127	\N	COMPLETED	2026-12-04 12:48:00	2026-12-04 14:16:00
128	T01	54	3	128	\N	COMPLETED	2026-12-05 10:29:00	2026-12-05 12:25:00
129	T02	20	5	129	\N	COMPLETED	2026-12-05 11:28:00	2026-12-05 14:08:00
135	T01	48	6	135	\N	COMPLETED	2026-12-06 10:03:00	2026-12-06 11:15:00
138	T02	18	4	138	\N	OPEN	2026-12-06 10:51:21.769	\N
139	T05	28	6	139	\N	OPEN	2026-12-06 10:23:21.788	\N
140	T07	46	2	140	\N	OPEN	2026-12-06 10:07:21.809	\N
101	T04	34	5	101	\N	COMPLETED	2026-11-28 13:51:00	2026-11-28 16:08:00
102	T05	41	6	102	\N	COMPLETED	2026-11-28 15:08:00	2026-11-28 16:56:00
103	T06	28	4	103	\N	COMPLETED	2026-11-28 16:24:00	2026-11-28 18:24:00
133	T06	58	6	133	\N	COMPLETED	2026-12-05 16:27:00	2026-12-05 19:04:00
104	T07	9	3	104	\N	COMPLETED	2026-11-28 17:34:00	2026-11-28 20:16:00
105	T01	45	6	105	\N	COMPLETED	2026-11-29 10:29:00	2026-11-29 11:45:00
106	T02	12	6	106	\N	COMPLETED	2026-11-29 11:39:00	2026-11-29 13:22:00
107	T03	61	2	107	\N	COMPLETED	2026-11-29 12:33:00	2026-11-29 14:07:00
134	T07	18	2	134	\N	COMPLETED	2026-12-05 17:50:00	2026-12-05 19:44:00
108	T04	13	2	108	\N	COMPLETED	2026-11-29 13:48:00	2026-11-29 14:58:00
109	T05	48	6	109	\N	COMPLETED	2026-11-29 15:26:00	2026-11-29 17:56:00
110	T06	42	6	110	\N	COMPLETED	2026-11-29 16:27:00	2026-11-29 18:27:00
111	T07	12	6	111	\N	COMPLETED	2026-11-29 17:42:00	2026-11-29 19:18:00
136	T02	18	3	136	\N	COMPLETED	2026-12-06 11:44:00	2026-12-06 13:37:00
112	T08	12	3	112	\N	COMPLETED	2026-11-29 19:00:00	2026-11-29 20:59:00
113	T01	2	3	113	\N	COMPLETED	2026-11-29 20:11:00	2026-11-29 22:40:00
114	T01	30	2	114	\N	COMPLETED	2026-11-30 10:25:00	2026-11-30 12:08:00
115	T02	44	2	115	\N	COMPLETED	2026-11-30 11:29:00	2026-11-30 13:17:00
137	T03	59	6	137	\N	COMPLETED	2026-12-06 12:41:00	2026-12-06 15:00:00
116	T03	1	6	116	\N	COMPLETED	2026-11-30 12:33:00	2026-11-30 14:47:00
117	T04	46	3	117	\N	COMPLETED	2026-11-30 13:56:00	2026-11-30 15:29:00
118	T01	26	3	118	\N	COMPLETED	2026-12-01 10:30:00	2026-12-01 13:01:00
122	T01	19	5	122	\N	COMPLETED	2026-12-03 10:25:00	2026-12-03 12:06:00
123	T02	63	4	123	\N	COMPLETED	2026-12-03 11:25:00	2026-12-03 12:36:00
124	T03	23	2	124	\N	COMPLETED	2026-12-03 12:34:00	2026-12-03 14:21:00
130	T03	39	4	130	\N	COMPLETED	2026-12-05 12:51:00	2026-12-05 14:47:00
131	T04	11	6	131	\N	COMPLETED	2026-12-05 13:45:00	2026-12-05 16:18:00
132	T05	48	3	132	\N	COMPLETED	2026-12-05 15:26:00	2026-12-05 16:47:00
\.


--
-- Data for Name: services; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.services (service_id, service_name, category_id, price, duration_minutes) FROM stdin;
1	ทำสีแฟชั่น	1	1500.00	120
2	ยืดผมเคราติน	2	2500.00	180
3	ดัดผมธรรมชาติ	3	1800.00	150
4	ตัดผม + สระไดร์	4	350.00	45
5	ทรีทเม้นท์บำรุง	5	600.00	30
6	ทำไฮไลท์	1	2200.00	150
7	ทำสีปิดผมขาว	1	1200.00	90
8	สระไดร์	4	200.00	30
\.


--
-- Data for Name: staff; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.staff (staff_id, staff_name, phone, role_id, is_active, line_user_id) FROM stdin;
1	เจ้าของร้าน (Admin)	0800000001	1	t	\N
2	คุณมานพ (Manager)	0800000002	2	t	\N
3	ช่างแนน	0800000003	3	t	\N
4	ช่างบอส	0800000004	3	t	\N
5	ช่างฝน	0800000005	3	t	\N
6	ช่างเอ็ม	0800000006	3	t	\N
\.


--
-- Data for Name: staff_credentials; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.staff_credentials (credential_id, staff_id, username, password_hash, last_login, is_locked, failed_attempts) FROM stdin;
2	2	manager	$2b$10$XzFSgMUwmJQ7mRl74lWHDuhlMzjD.WQMQ/uAIlMLdOjD2GqznfNLO	2026-12-06 11:12:17.858143	f	0
3	3	nan	$2b$10$cY/QX6FpaS6aP4Jo89yYI.iqMxx6KVAbhZRt61wojcthaVnHaP7V6	2026-12-06 11:12:17.952326	f	0
4	4	boss	$2b$10$lf05cbpGY1P2tllHVwk/E.3IHH8jiOrSMcSiKgPlmnHfcg43jOz4.	2026-12-06 11:12:18.045258	f	0
5	5	fon	$2b$10$nKsFBYHOEM2m2yfJJ2RKA.GgvyHl2CgVPWFA3mSknTnIku5YRniQS	2026-12-06 11:12:18.140432	f	0
6	6	em	$2b$10$nKsFBYHOEM2m2yfJJ2RKA.GgvyHl2CgVPWFA3mSknTnIku5YRniQS	2026-12-06 11:12:18.233777	f	0
1	1	admin	$2b$10$ihLIfgC.kaD1N/hP1RrjAudLaSWQcgA6ZhX58wglL2iUEvyEfBb5a	2026-12-06 11:12:33.4995	f	0
\.


--
-- Data for Name: stock_alerts; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.stock_alerts (alert_id, product_id, level, stock_at, threshold, is_read, line_sent, created_at) FROM stdin;
1	7	WARNING	100.00	100.00	f	f	2026-11-28 12:52:00
2	13	CRITICAL	0.00	6.00	f	f	2026-11-30 14:11:00
3	8	WARNING	55.00	60.00	f	f	2026-12-03 12:49:00
4	14	WARNING	4.00	4.00	f	f	2026-12-03 12:49:00
5	10	WARNING	50.00	50.00	f	f	2026-12-05 11:43:00
6	12	WARNING	40.00	60.00	f	f	2026-12-05 18:05:00
7	4	WARNING	5.00	5.00	f	f	2026-12-06 10:18:00
\.


--
-- Data for Name: suppliers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.suppliers (supplier_id, supplier_name, contact_name, phone, address) FROM stdin;
1	บจก. บิวตี้ซัพพลาย	คุณต้อม	021234567	\N
2	ร้านเคมีผมสำเพ็ง	เจ๊หมวย	026667777	\N
\.


--
-- Data for Name: vouchers; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.vouchers (voucher_id, voucher_name, price, opt_a_credit, opt_b_product_credit, opt_b_total_value, opt_c_treatments, validity_years) FROM stdin;
1	Voucher 3,500	3500.00	3675.00	245.00	3745.00	1.0	1
2	Voucher 5,000	5000.00	5350.00	450.00	5450.00	1.5	1
3	Voucher 8,000	8000.00	8720.00	800.00	8800.00	2.5	1
4	Voucher 10,000	10000.00	11000.00	1200.00	11200.00	3.5	1
5	Voucher 15,000	15000.00	16800.00	2250.00	17250.00	6.0	2
6	Voucher 20,000	20000.00	23000.00	3400.00	23400.00	8.0	2
7	Voucher 25,000	25000.00	29250.00	5000.00	30000.00	10.0	3
8	Voucher 30,000	30000.00	36000.00	7500.00	37500.00	12.0	3
\.


--
-- Name: appointments_appointment_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.appointments_appointment_id_seq', 41, true);


--
-- Name: audit_logs_audit_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_audit_id_seq', 295, true);


--
-- Name: customer_vouchers_customer_voucher_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.customer_vouchers_customer_voucher_id_seq', 15, true);


--
-- Name: customers_customer_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.customers_customer_id_seq', 63, true);


--
-- Name: inventory_logs_log_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inventory_logs_log_id_seq', 511, true);


--
-- Name: order_details_order_detail_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_details_order_detail_id_seq', 194, true);


--
-- Name: order_promotions_order_promo_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_promotions_order_promo_id_seq', 22, true);


--
-- Name: orders_order_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_order_id_seq', 140, true);


--
-- Name: preset_items_preset_item_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.preset_items_preset_item_id_seq', 21, true);


--
-- Name: presets_preset_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.presets_preset_id_seq', 7, true);


--
-- Name: product_categories_category_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.product_categories_category_id_seq', 4, true);


--
-- Name: products_product_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.products_product_id_seq', 16, true);


--
-- Name: promotions_promo_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.promotions_promo_id_seq', 4, true);


--
-- Name: purchase_order_details_po_detail_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.purchase_order_details_po_detail_id_seq', 8, true);


--
-- Name: purchase_orders_po_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.purchase_orders_po_id_seq', 4, true);


--
-- Name: refresh_tokens_token_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.refresh_tokens_token_id_seq', 7, true);


--
-- Name: service_categories_category_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.service_categories_category_id_seq', 5, true);


--
-- Name: service_chemical_usages_usage_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.service_chemical_usages_usage_id_seq', 485, true);


--
-- Name: service_history_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.service_history_history_id_seq', 175, true);


--
-- Name: service_sessions_session_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.service_sessions_session_id_seq', 140, true);


--
-- Name: services_service_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.services_service_id_seq', 8, true);


--
-- Name: staff_credentials_credential_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.staff_credentials_credential_id_seq', 6, true);


--
-- Name: staff_staff_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.staff_staff_id_seq', 6, true);


--
-- Name: stock_alerts_alert_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.stock_alerts_alert_id_seq', 7, true);


--
-- Name: suppliers_supplier_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.suppliers_supplier_id_seq', 2, true);


--
-- Name: vouchers_voucher_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.vouchers_voucher_id_seq', 8, true);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (appointment_id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (audit_id);


--
-- Name: customer_vouchers customer_vouchers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_vouchers
    ADD CONSTRAINT customer_vouchers_pkey PRIMARY KEY (customer_voucher_id);


--
-- Name: customers customers_phone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_phone_key UNIQUE (phone);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (customer_id);


--
-- Name: inventory_logs inventory_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_pkey PRIMARY KEY (log_id);


--
-- Name: order_details order_details_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details
    ADD CONSTRAINT order_details_pkey PRIMARY KEY (order_detail_id);


--
-- Name: order_promotions order_promotions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_promotions
    ADD CONSTRAINT order_promotions_pkey PRIMARY KEY (order_promo_id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (order_id);


--
-- Name: preset_items preset_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preset_items
    ADD CONSTRAINT preset_items_pkey PRIMARY KEY (preset_item_id);


--
-- Name: presets presets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presets
    ADD CONSTRAINT presets_pkey PRIMARY KEY (preset_id);


--
-- Name: product_categories product_categories_category_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT product_categories_category_name_key UNIQUE (category_name);


--
-- Name: product_categories product_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT product_categories_pkey PRIMARY KEY (category_id);


--
-- Name: products products_barcode_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_barcode_key UNIQUE (barcode);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (product_id);


--
-- Name: promotions promotions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.promotions
    ADD CONSTRAINT promotions_pkey PRIMARY KEY (promo_id);


--
-- Name: purchase_order_details purchase_order_details_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_details
    ADD CONSTRAINT purchase_order_details_pkey PRIMARY KEY (po_detail_id);


--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (po_id);


--
-- Name: purchase_orders purchase_orders_po_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_po_number_key UNIQUE (po_number);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (token_id);


--
-- Name: refresh_tokens refresh_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (role_id);


--
-- Name: salon_tables salon_tables_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.salon_tables
    ADD CONSTRAINT salon_tables_pkey PRIMARY KEY (table_number);


--
-- Name: service_categories service_categories_category_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_categories
    ADD CONSTRAINT service_categories_category_name_key UNIQUE (category_name);


--
-- Name: service_categories service_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_categories
    ADD CONSTRAINT service_categories_pkey PRIMARY KEY (category_id);


--
-- Name: service_chemical_usages service_chemical_usages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_chemical_usages
    ADD CONSTRAINT service_chemical_usages_pkey PRIMARY KEY (usage_id);


--
-- Name: service_history service_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history
    ADD CONSTRAINT service_history_pkey PRIMARY KEY (history_id);


--
-- Name: service_sessions service_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions
    ADD CONSTRAINT service_sessions_pkey PRIMARY KEY (session_id);


--
-- Name: services services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (service_id);


--
-- Name: staff_credentials staff_credentials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_credentials
    ADD CONSTRAINT staff_credentials_pkey PRIMARY KEY (credential_id);


--
-- Name: staff_credentials staff_credentials_staff_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_credentials
    ADD CONSTRAINT staff_credentials_staff_id_key UNIQUE (staff_id);


--
-- Name: staff_credentials staff_credentials_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_credentials
    ADD CONSTRAINT staff_credentials_username_key UNIQUE (username);


--
-- Name: staff staff_phone_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_phone_key UNIQUE (phone);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (staff_id);


--
-- Name: stock_alerts stock_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_alerts
    ADD CONSTRAINT stock_alerts_pkey PRIMARY KEY (alert_id);


--
-- Name: suppliers suppliers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (supplier_id);


--
-- Name: vouchers vouchers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vouchers
    ADD CONSTRAINT vouchers_pkey PRIMARY KEY (voucher_id);


--
-- Name: idx_audit_action; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_action ON public.audit_logs USING btree (action);


--
-- Name: idx_audit_staff; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_staff ON public.audit_logs USING btree (staff_id);


--
-- Name: idx_chem_usage_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chem_usage_history ON public.service_chemical_usages USING btree (history_id);


--
-- Name: idx_customers_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_customers_phone ON public.customers USING btree (phone);


--
-- Name: idx_inv_logs_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inv_logs_created ON public.inventory_logs USING btree (created_at);


--
-- Name: idx_inv_logs_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inv_logs_product ON public.inventory_logs USING btree (product_id);


--
-- Name: idx_inv_logs_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inv_logs_type ON public.inventory_logs USING btree (transaction_type);


--
-- Name: idx_preset_items_preset; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_preset_items_preset ON public.preset_items USING btree (preset_id);


--
-- Name: idx_products_minstock; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_minstock ON public.products USING btree (min_stock_level);


--
-- Name: idx_products_stock; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_stock ON public.products USING btree (current_stock);


--
-- Name: idx_sessions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_status ON public.service_sessions USING btree (status);


--
-- Name: idx_sessions_table; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sessions_table ON public.service_sessions USING btree (table_number);


--
-- Name: idx_svc_history_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_svc_history_customer ON public.service_history USING btree (customer_id);


--
-- Name: uq_open_session_per_table; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_open_session_per_table ON public.service_sessions USING btree (table_number) WHERE ((status)::text = 'OPEN'::text);


--
-- Name: audit_logs trg_audit_logs_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_logs_immutable BEFORE DELETE OR UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.forbid_mutation();


--
-- Name: inventory_logs trg_inventory_logs_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_inventory_logs_immutable BEFORE DELETE OR UPDATE ON public.inventory_logs FOR EACH ROW EXECUTE FUNCTION public.forbid_mutation();


--
-- Name: appointments appointments_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(customer_id);


--
-- Name: appointments appointments_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id);


--
-- Name: appointments appointments_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: audit_logs audit_logs_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: customer_vouchers customer_vouchers_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_vouchers
    ADD CONSTRAINT customer_vouchers_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(customer_id);


--
-- Name: customer_vouchers customer_vouchers_voucher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_vouchers
    ADD CONSTRAINT customer_vouchers_voucher_id_fkey FOREIGN KEY (voucher_id) REFERENCES public.vouchers(voucher_id);


--
-- Name: service_sessions fk_session_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions
    ADD CONSTRAINT fk_session_order FOREIGN KEY (order_id) REFERENCES public.orders(order_id);


--
-- Name: inventory_logs inventory_logs_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.staff(staff_id);


--
-- Name: inventory_logs inventory_logs_history_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_history_id_fkey FOREIGN KEY (history_id) REFERENCES public.service_history(history_id);


--
-- Name: inventory_logs inventory_logs_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(order_id);


--
-- Name: inventory_logs inventory_logs_po_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_po_id_fkey FOREIGN KEY (po_id) REFERENCES public.purchase_orders(po_id);


--
-- Name: inventory_logs inventory_logs_preset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_preset_id_fkey FOREIGN KEY (preset_id) REFERENCES public.presets(preset_id);


--
-- Name: inventory_logs inventory_logs_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(product_id);


--
-- Name: inventory_logs inventory_logs_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_logs
    ADD CONSTRAINT inventory_logs_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.service_sessions(session_id);


--
-- Name: order_details order_details_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details
    ADD CONSTRAINT order_details_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(order_id) ON DELETE CASCADE;


--
-- Name: order_details order_details_preset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details
    ADD CONSTRAINT order_details_preset_id_fkey FOREIGN KEY (preset_id) REFERENCES public.presets(preset_id);


--
-- Name: order_details order_details_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details
    ADD CONSTRAINT order_details_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(product_id);


--
-- Name: order_details order_details_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details
    ADD CONSTRAINT order_details_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id);


--
-- Name: order_details order_details_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_details
    ADD CONSTRAINT order_details_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: order_promotions order_promotions_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_promotions
    ADD CONSTRAINT order_promotions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(order_id) ON DELETE CASCADE;


--
-- Name: order_promotions order_promotions_promo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_promotions
    ADD CONSTRAINT order_promotions_promo_id_fkey FOREIGN KEY (promo_id) REFERENCES public.promotions(promo_id);


--
-- Name: orders orders_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(customer_id);


--
-- Name: orders orders_customer_voucher_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_voucher_id_fkey FOREIGN KEY (customer_voucher_id) REFERENCES public.customer_vouchers(customer_voucher_id);


--
-- Name: orders orders_paid_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_paid_confirmed_by_fkey FOREIGN KEY (paid_confirmed_by) REFERENCES public.staff(staff_id);


--
-- Name: orders orders_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.service_sessions(session_id);


--
-- Name: orders orders_voided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_voided_by_fkey FOREIGN KEY (voided_by) REFERENCES public.staff(staff_id);


--
-- Name: preset_items preset_items_preset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preset_items
    ADD CONSTRAINT preset_items_preset_id_fkey FOREIGN KEY (preset_id) REFERENCES public.presets(preset_id) ON DELETE CASCADE;


--
-- Name: preset_items preset_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preset_items
    ADD CONSTRAINT preset_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(product_id);


--
-- Name: presets presets_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presets
    ADD CONSTRAINT presets_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.staff(staff_id);


--
-- Name: presets presets_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.presets
    ADD CONSTRAINT presets_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.services(service_id);


--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.product_categories(category_id);


--
-- Name: purchase_order_details purchase_order_details_po_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_details
    ADD CONSTRAINT purchase_order_details_po_id_fkey FOREIGN KEY (po_id) REFERENCES public.purchase_orders(po_id) ON DELETE CASCADE;


--
-- Name: purchase_order_details purchase_order_details_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_order_details
    ADD CONSTRAINT purchase_order_details_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(product_id);


--
-- Name: purchase_orders purchase_orders_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.staff(staff_id);


--
-- Name: purchase_orders purchase_orders_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(supplier_id);


--
-- Name: refresh_tokens refresh_tokens_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(customer_id) ON DELETE CASCADE;


--
-- Name: refresh_tokens refresh_tokens_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id) ON DELETE CASCADE;


--
-- Name: service_chemical_usages service_chemical_usages_history_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_chemical_usages
    ADD CONSTRAINT service_chemical_usages_history_id_fkey FOREIGN KEY (history_id) REFERENCES public.service_history(history_id) ON DELETE CASCADE;


--
-- Name: service_chemical_usages service_chemical_usages_preset_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_chemical_usages
    ADD CONSTRAINT service_chemical_usages_preset_item_id_fkey FOREIGN KEY (preset_item_id) REFERENCES public.preset_items(preset_item_id);


--
-- Name: service_chemical_usages service_chemical_usages_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_chemical_usages
    ADD CONSTRAINT service_chemical_usages_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(product_id);


--
-- Name: service_history service_history_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history
    ADD CONSTRAINT service_history_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(customer_id);


--
-- Name: service_history service_history_order_detail_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history
    ADD CONSTRAINT service_history_order_detail_id_fkey FOREIGN KEY (order_detail_id) REFERENCES public.order_details(order_detail_id);


--
-- Name: service_history service_history_preset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history
    ADD CONSTRAINT service_history_preset_id_fkey FOREIGN KEY (preset_id) REFERENCES public.presets(preset_id);


--
-- Name: service_history service_history_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history
    ADD CONSTRAINT service_history_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.service_sessions(session_id);


--
-- Name: service_history service_history_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_history
    ADD CONSTRAINT service_history_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: service_sessions service_sessions_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions
    ADD CONSTRAINT service_sessions_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(appointment_id);


--
-- Name: service_sessions service_sessions_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions
    ADD CONSTRAINT service_sessions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(customer_id);


--
-- Name: service_sessions service_sessions_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions
    ADD CONSTRAINT service_sessions_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id);


--
-- Name: service_sessions service_sessions_table_number_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_sessions
    ADD CONSTRAINT service_sessions_table_number_fkey FOREIGN KEY (table_number) REFERENCES public.salon_tables(table_number);


--
-- Name: services services_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.service_categories(category_id);


--
-- Name: staff_credentials staff_credentials_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff_credentials
    ADD CONSTRAINT staff_credentials_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(staff_id) ON DELETE CASCADE;


--
-- Name: staff staff_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(role_id);


--
-- Name: stock_alerts stock_alerts_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.stock_alerts
    ADD CONSTRAINT stock_alerts_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(product_id);


--
-- PostgreSQL database dump complete
--

\unrestrict 1di6gfhNJBuQamgoFR5e3imfzZGUTssglieP7qeNnajiWEkoeYpMcL5gQgkozeJ

